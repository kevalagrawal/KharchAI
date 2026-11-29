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
