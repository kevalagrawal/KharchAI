-- Smart Expense Tracker: complete database setup (GENERATED, do not edit).
-- Source: supabase/migrations/*.sql. Regenerate with: npm run db:bundle
-- Paste into Supabase Dashboard -> SQL Editor -> New query -> Run.
-- Run once on a fresh project. Uses Supabase's built-in auth schema.

begin;

-- >>>>>>>>>> 20261129000001_initial_schema.sql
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

-- >>>>>>>>>> 20261129000002_rls_policies.sql
-- =====================================================================
-- Smart Expense Tracker — 0002 Row Level Security
--
-- Every user-data table has RLS enabled. The API uses the signed-in
-- user's JWT, so auth.uid() inside these policies is that user.
-- `(select auth.uid())` is used so Postgres evaluates it once per query.
-- =====================================================================

alter table public.profiles     enable row level security;
alter table public.categories   enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets      enable row level security;

-- ---------------------------------------------------------------------
-- Privileges: only signed-in users touch these tables; anon gets nothing.
-- (RLS still restricts *which rows* an authenticated user can touch.)
-- ---------------------------------------------------------------------
revoke all on public.profiles, public.categories, public.transactions, public.budgets from anon;
grant usage on schema public to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.categories   to authenticated;
grant select, insert, update, delete on public.transactions to authenticated;
grant select, insert, update, delete on public.budgets      to authenticated;

-- ---------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

-- Normally created by the signup trigger; allowed so the API can self-heal
-- a missing profile row, but only for the caller's own id.
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check (id = (select auth.uid()));

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- categories: read system + own; write only own custom categories
-- ---------------------------------------------------------------------
drop policy if exists "categories_select_system_or_own" on public.categories;
create policy "categories_select_system_or_own" on public.categories
  for select to authenticated
  using (user_id is null or user_id = (select auth.uid()));

drop policy if exists "categories_insert_own" on public.categories;
create policy "categories_insert_own" on public.categories
  for insert to authenticated
  with check (user_id = (select auth.uid()) and is_default = false);

drop policy if exists "categories_update_own" on public.categories;
create policy "categories_update_own" on public.categories
  for update to authenticated
  using (user_id = (select auth.uid()) and is_default = false)
  with check (user_id = (select auth.uid()) and is_default = false);

drop policy if exists "categories_delete_own" on public.categories;
create policy "categories_delete_own" on public.categories
  for delete to authenticated
  using (user_id = (select auth.uid()) and is_default = false);

-- ---------------------------------------------------------------------
-- transactions: full CRUD on own rows; category must be visible to user
-- (system or own). The validate_transaction_category trigger additionally
-- enforces ownership and type matching.
-- ---------------------------------------------------------------------
drop policy if exists "transactions_select_own" on public.transactions;
create policy "transactions_select_own" on public.transactions
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "transactions_insert_own" on public.transactions;
create policy "transactions_insert_own" on public.transactions
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.categories c
      where c.id = category_id
        and (c.user_id is null or c.user_id = (select auth.uid()))
    )
  );

drop policy if exists "transactions_update_own" on public.transactions;
create policy "transactions_update_own" on public.transactions
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.categories c
      where c.id = category_id
        and (c.user_id is null or c.user_id = (select auth.uid()))
    )
  );

drop policy if exists "transactions_delete_own" on public.transactions;
create policy "transactions_delete_own" on public.transactions
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- budgets
-- ---------------------------------------------------------------------
drop policy if exists "budgets_select_own" on public.budgets;
create policy "budgets_select_own" on public.budgets
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "budgets_insert_own" on public.budgets;
create policy "budgets_insert_own" on public.budgets
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id
          and (c.user_id is null or c.user_id = (select auth.uid()))
      )
    )
  );

drop policy if exists "budgets_update_own" on public.budgets;
create policy "budgets_update_own" on public.budgets
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id
          and (c.user_id is null or c.user_id = (select auth.uid()))
      )
    )
  );

drop policy if exists "budgets_delete_own" on public.budgets;
create policy "budgets_delete_own" on public.budgets
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- >>>>>>>>>> 20261129000003_analytics_functions.sql
-- =====================================================================
-- Smart Expense Tracker — 0003 aggregate functions (called via RPC)
--
-- All functions are SECURITY INVOKER: they run with the caller's
-- privileges, so RLS applies. They also filter by auth.uid() explicitly.
-- Date parameters are plain DATEs (calendar days) — no timezone shifts.
-- A NULL bound means "unbounded".
-- =====================================================================

-- Totals for a period ---------------------------------------------------
create or replace function public.get_period_summary(p_start date default null, p_end date default null)
returns table (
  total_income   numeric,
  total_expenses numeric,
  income_count   bigint,
  expense_count  bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    coalesce(sum(t.amount) filter (where t.type = 'income'), 0)::numeric(14, 2),
    coalesce(sum(t.amount) filter (where t.type = 'expense'), 0)::numeric(14, 2),
    count(*) filter (where t.type = 'income'),
    count(*) filter (where t.type = 'expense')
  from public.transactions t
  where t.user_id = (select auth.uid())
    and (p_start is null or t.transaction_date >= p_start)
    and (p_end   is null or t.transaction_date <= p_end);
$$;

-- Totals per category for a period ---------------------------------------
create or replace function public.get_category_breakdown(
  p_start date,
  p_end   date,
  p_type  text default 'expense'
)
returns table (
  category_id       uuid,
  name              text,
  icon              text,
  color             text,
  total             numeric,
  transaction_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.id, c.name, c.icon, c.color,
         sum(t.amount)::numeric(14, 2) as total,
         count(*) as transaction_count
  from public.transactions t
  join public.categories c on c.id = t.category_id
  where t.user_id = (select auth.uid())
    and t.type = p_type
    and (p_start is null or t.transaction_date >= p_start)
    and (p_end   is null or t.transaction_date <= p_end)
  group by c.id, c.name, c.icon, c.color
  order by total desc, c.name;
$$;

-- Income / expense per calendar month (gap-filled) ------------------------
create or replace function public.get_monthly_totals(p_start date, p_end date)
returns table (
  month_start    date,
  total_income   numeric,
  total_expenses numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  with months as (
    select gs::date as month_start
    from generate_series(
      date_trunc('month', p_start::timestamp),
      date_trunc('month', p_end::timestamp),
      interval '1 month'
    ) as gs
  )
  select
    m.month_start,
    coalesce(sum(t.amount) filter (where t.type = 'income'), 0)::numeric(14, 2),
    coalesce(sum(t.amount) filter (where t.type = 'expense'), 0)::numeric(14, 2)
  from months m
  left join public.transactions t
    on t.user_id = (select auth.uid())
   and t.transaction_date >= m.month_start
   and t.transaction_date <  (m.month_start + interval '1 month')::date
   and t.transaction_date between p_start and p_end
  group by m.month_start
  order by m.month_start;
$$;

-- Income / expense per day (gap-filled) -----------------------------------
create or replace function public.get_daily_totals(p_start date, p_end date)
returns table (
  day            date,
  total_income   numeric,
  total_expenses numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  with days as (
    select gs::date as day
    from generate_series(p_start::timestamp, p_end::timestamp, interval '1 day') as gs
  )
  select
    d.day,
    coalesce(sum(t.amount) filter (where t.type = 'income'), 0)::numeric(14, 2),
    coalesce(sum(t.amount) filter (where t.type = 'expense'), 0)::numeric(14, 2)
  from days d
  left join public.transactions t
    on t.user_id = (select auth.uid())
   and t.transaction_date = d.day
  group by d.day
  order by d.day;
$$;

-- Budgets for a month with actual spend -----------------------------------
-- Overall budget (category_id NULL) is compared with ALL expenses of the
-- month; category budgets with that category's expenses only. The two are
-- reported separately so nothing is double-counted.
create or replace function public.get_budget_summary(p_month int, p_year int)
returns table (
  budget_id       uuid,
  category_id     uuid,
  category_name   text,
  category_icon   text,
  category_color  text,
  amount          numeric,
  spent           numeric,
  created_at      timestamptz,
  updated_at      timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  with bounds as (
    select make_date(p_year, p_month, 1) as start_date,
           (make_date(p_year, p_month, 1) + interval '1 month')::date as end_date
  ),
  expenses as (
    select t.category_id, sum(t.amount) as total
    from public.transactions t, bounds b
    where t.user_id = (select auth.uid())
      and t.type = 'expense'
      and t.transaction_date >= b.start_date
      and t.transaction_date <  b.end_date
    group by t.category_id
  )
  select
    bu.id,
    bu.category_id,
    c.name,
    c.icon,
    c.color,
    bu.amount,
    (case
      when bu.category_id is null then coalesce((select sum(e.total) from expenses e), 0)
      else coalesce((select e.total from expenses e where e.category_id = bu.category_id), 0)
    end)::numeric(14, 2) as spent,
    bu.created_at,
    bu.updated_at
  from public.budgets bu
  left join public.categories c on c.id = bu.category_id
  where bu.user_id = (select auth.uid())
    and bu.month = p_month
    and bu.year  = p_year
  order by (bu.category_id is not null), c.name;
$$;

-- Safe category deletion with reassignment --------------------------------
-- Moves the caller's transactions from one custom category to another
-- category of the same type, then deletes the source. Atomic.
-- Budgets attached to the deleted category are removed (ON DELETE CASCADE).
create or replace function public.reassign_and_delete_category(
  p_category_id        uuid,
  p_target_category_id uuid
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid         uuid := (select auth.uid());
  v_source_type text;
  v_target_type text;
  v_moved       bigint;
begin
  select c.type into v_source_type
  from public.categories c
  where c.id = p_category_id and c.user_id = v_uid and c.is_default = false;
  if not found then
    raise exception 'Category not found' using errcode = 'P0002';
  end if;

  if p_target_category_id = p_category_id then
    raise exception 'Target category must be different' using errcode = '22023';
  end if;

  select c.type into v_target_type
  from public.categories c
  where c.id = p_target_category_id and (c.user_id is null or c.user_id = v_uid);
  if not found then
    raise exception 'Target category not found' using errcode = 'P0002';
  end if;

  if v_target_type <> v_source_type then
    raise exception 'Target category must be of the same type' using errcode = '22023';
  end if;

  update public.transactions
     set category_id = p_target_category_id
   where category_id = p_category_id
     and user_id = v_uid;
  get diagnostics v_moved = row_count;

  delete from public.categories where id = p_category_id and user_id = v_uid;
  return v_moved;
end;
$$;

-- Function privileges: authenticated users only ---------------------------
revoke execute on function public.get_period_summary(date, date)               from public, anon;
revoke execute on function public.get_category_breakdown(date, date, text)     from public, anon;
revoke execute on function public.get_monthly_totals(date, date)               from public, anon;
revoke execute on function public.get_daily_totals(date, date)                 from public, anon;
revoke execute on function public.get_budget_summary(int, int)                 from public, anon;
revoke execute on function public.reassign_and_delete_category(uuid, uuid)     from public, anon;
revoke execute on function public.handle_new_user()                            from public, anon, authenticated;

grant execute on function public.get_period_summary(date, date)               to authenticated;
grant execute on function public.get_category_breakdown(date, date, text)     to authenticated;
grant execute on function public.get_monthly_totals(date, date)               to authenticated;
grant execute on function public.get_daily_totals(date, date)                 to authenticated;
grant execute on function public.get_budget_summary(int, int)                 to authenticated;
grant execute on function public.reassign_and_delete_category(uuid, uuid)     to authenticated;

-- >>>>>>>>>> 20261129000004_seed_default_categories.sql
-- =====================================================================
-- Smart Expense Tracker — 0004 default (system) categories
-- Idempotent: safe to run more than once. Mirrors ../seed.sql.
-- =====================================================================

insert into public.categories (user_id, name, type, icon, color, is_default) values
  (null, 'Food & Dining',   'expense', 'utensils',           '#f97316', true),
  (null, 'Transportation',  'expense', 'car',                '#3b82f6', true),
  (null, 'Shopping',        'expense', 'shopping-bag',       '#ec4899', true),
  (null, 'Entertainment',   'expense', 'clapperboard',       '#a855f7', true),
  (null, 'Healthcare',      'expense', 'heart-pulse',        '#ef4444', true),
  (null, 'Education',       'expense', 'graduation-cap',     '#6366f1', true),
  (null, 'Rent & Housing',  'expense', 'home',               '#14b8a6', true),
  (null, 'Utilities',       'expense', 'zap',                '#eab308', true),
  (null, 'Travel',          'expense', 'plane',              '#0ea5e9', true),
  (null, 'Personal Care',   'expense', 'sparkles',           '#f43f5e', true),
  (null, 'Subscriptions',   'expense', 'repeat',             '#8b5cf6', true),
  (null, 'Other',           'expense', 'tag',                '#64748b', true),
  (null, 'Salary',          'income',  'briefcase',          '#10b981', true),
  (null, 'Freelancing',     'income',  'laptop',             '#06b6d4', true),
  (null, 'Business',        'income',  'building',           '#0d9488', true),
  (null, 'Investments',     'income',  'trending-up',        '#22c55e', true),
  (null, 'Gifts',           'income',  'gift',               '#d946ef', true),
  (null, 'Other Income',    'income',  'circle-dollar-sign', '#84cc16', true)
on conflict do nothing;

-- >>>>>>>>>> 20261130000005_budget_labels.sql
-- =====================================================================
-- Smart Expense Tracker — 0005 budget labels
-- A short description for what a budget covers. Required (by the API) when
-- the budget's category is the generic "Other" category.
-- Safe to run on a database that already has 0001–0004 applied.
-- =====================================================================

alter table public.budgets
  add column if not exists label text
  check (label is null or char_length(btrim(label)) between 1 and 60);

-- get_budget_summary now also returns the label (return type changes, so
-- the function must be dropped and recreated).
drop function if exists public.get_budget_summary(int, int);

create function public.get_budget_summary(p_month int, p_year int)
returns table (
  budget_id       uuid,
  category_id     uuid,
  category_name   text,
  category_icon   text,
  category_color  text,
  label           text,
  amount          numeric,
  spent           numeric,
  created_at      timestamptz,
  updated_at      timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  with bounds as (
    select make_date(p_year, p_month, 1) as start_date,
           (make_date(p_year, p_month, 1) + interval '1 month')::date as end_date
  ),
  expenses as (
    select t.category_id, sum(t.amount) as total
    from public.transactions t, bounds b
    where t.user_id = (select auth.uid())
      and t.type = 'expense'
      and t.transaction_date >= b.start_date
      and t.transaction_date <  b.end_date
    group by t.category_id
  )
  select
    bu.id,
    bu.category_id,
    c.name,
    c.icon,
    c.color,
    bu.label,
    bu.amount,
    (case
      when bu.category_id is null then coalesce((select sum(e.total) from expenses e), 0)
      else coalesce((select e.total from expenses e where e.category_id = bu.category_id), 0)
    end)::numeric(14, 2) as spent,
    bu.created_at,
    bu.updated_at
  from public.budgets bu
  left join public.categories c on c.id = bu.category_id
  where bu.user_id = (select auth.uid())
    and bu.month = p_month
    and bu.year  = p_year
  order by (bu.category_id is not null), c.name;
$$;

revoke execute on function public.get_budget_summary(int, int) from public, anon;
grant execute on function public.get_budget_summary(int, int) to authenticated;

commit;
