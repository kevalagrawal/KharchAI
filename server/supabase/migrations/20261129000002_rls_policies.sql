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
