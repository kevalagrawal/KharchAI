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
