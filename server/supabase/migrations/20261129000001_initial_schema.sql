-- =====================================================================
-- Smart Expense Tracker — 0001 initial schema
-- Tables: profiles, categories, transactions, budgets
-- Identity comes from Supabase Auth (auth.users).
-- Money is stored as NUMERIC(14,2) — never floating point.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Shared trigger: keep updated_at current
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- profiles: one row per auth user
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text check (full_name is null or char_length(full_name) <= 100),
  email       text,
  currency    char(3) not null default 'INR' check (currency ~ '^[A-Z]{3}$'),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Create a profile automatically when a user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill profiles for users that existed before this migration.
insert into public.profiles (id, email, full_name)
select u.id, u.email, nullif(btrim(coalesce(u.raw_user_meta_data ->> 'full_name', '')), '')
from auth.users u
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- categories: system defaults (user_id NULL) + per-user custom categories
-- ---------------------------------------------------------------------
create table if not exists public.categories (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 50),
  type        text not null check (type in ('income', 'expense')),
  icon        text not null default 'tag' check (char_length(icon) between 1 and 40),
  color       text not null default '#64748b' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  is_default  boolean not null default false,
  created_at  timestamptz not null default now(),
  -- System categories have no owner; custom categories always have one.
  constraint categories_owner_matches_default check (
    (is_default and user_id is null) or (not is_default and user_id is not null)
  )
);

-- A name may appear once per owner (or once among system categories) per type.
create unique index if not exists categories_unique_name_per_owner
  on public.categories (
    coalesce(user_id, '00000000-0000-0000-0000-000000000000'::uuid),
    lower(name),
    type
  );
create index if not exists categories_user_id_idx on public.categories (user_id);

-- ---------------------------------------------------------------------
-- transactions
-- ---------------------------------------------------------------------
create table if not exists public.transactions (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  category_id       uuid not null references public.categories (id) on delete restrict,
  amount            numeric(14, 2) not null check (amount > 0),
  type              text not null check (type in ('income', 'expense')),
  description       text not null default '' check (char_length(description) <= 255),
  transaction_date  date not null default current_date,
  payment_method    text not null default 'other' check (
    payment_method in ('cash', 'credit_card', 'debit_card', 'upi', 'bank_transfer', 'wallet', 'other')
  ),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists transactions_user_date_idx
  on public.transactions (user_id, transaction_date desc);
create index if not exists transactions_user_type_date_idx
  on public.transactions (user_id, type, transaction_date);
create index if not exists transactions_category_id_idx
  on public.transactions (category_id);

create trigger transactions_set_updated_at
  before update on public.transactions
  for each row execute function public.set_updated_at();

-- The category must be a system category or belong to the same user,
-- and its type must match the transaction type. Enforced in the database
-- so it holds even if the API layer is bypassed.
create or replace function public.validate_transaction_category()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_owner uuid;
  v_type  text;
begin
  select c.user_id, c.type into v_owner, v_type
  from public.categories c
  where c.id = new.category_id;

  if not found then
    raise exception 'Category not found' using errcode = '23503';
  end if;
  if v_owner is not null and v_owner <> new.user_id then
    raise exception 'Category does not belong to this user' using errcode = '42501';
  end if;
  if v_type <> new.type then
    raise exception 'Category type (%) does not match transaction type (%)', v_type, new.type
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger transactions_validate_category
  before insert or update of category_id, type, user_id on public.transactions
  for each row execute function public.validate_transaction_category();

-- ---------------------------------------------------------------------
-- budgets: category_id NULL = overall monthly budget
-- ---------------------------------------------------------------------
create table if not exists public.budgets (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  category_id  uuid references public.categories (id) on delete cascade,
  amount       numeric(14, 2) not null check (amount > 0),
  month        smallint not null check (month between 1 and 12),
  year         smallint not null check (year between 2000 and 2100),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- One budget per (user, category, month, year)…
create unique index if not exists budgets_unique_category_month
  on public.budgets (user_id, category_id, year, month)
  where category_id is not null;
-- …and one overall budget per (user, month, year).
create unique index if not exists budgets_unique_overall_month
  on public.budgets (user_id, year, month)
  where category_id is null;
create index if not exists budgets_user_period_idx on public.budgets (user_id, year, month);
create index if not exists budgets_category_id_idx on public.budgets (category_id);

create trigger budgets_set_updated_at
  before update on public.budgets
  for each row execute function public.set_updated_at();

create or replace function public.validate_budget_category()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_owner uuid;
  v_type  text;
begin
  if new.category_id is null then
    return new;
  end if;

  select c.user_id, c.type into v_owner, v_type
  from public.categories c
  where c.id = new.category_id;

  if not found then
    raise exception 'Category not found' using errcode = '23503';
  end if;
  if v_owner is not null and v_owner <> new.user_id then
    raise exception 'Category does not belong to this user' using errcode = '42501';
  end if;
  if v_type <> 'expense' then
    raise exception 'Budgets can only be set for expense categories' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger budgets_validate_category
  before insert or update of category_id, user_id on public.budgets
  for each row execute function public.validate_budget_category();

-- ---------------------------------------------------------------------
-- Category integrity: ownership/default flags are immutable, and a
-- category's type cannot change while transactions reference it.
-- ---------------------------------------------------------------------
create or replace function public.protect_category_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.user_id is distinct from old.user_id or new.is_default <> old.is_default then
    raise exception 'Category ownership cannot be changed' using errcode = '42501';
  end if;
  if new.type <> old.type and exists (
    select 1 from public.transactions t where t.category_id = old.id
  ) then
    raise exception 'Cannot change the type of a category that has transactions' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger categories_protect_changes
  before update on public.categories
  for each row execute function public.protect_category_changes();
