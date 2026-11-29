import {
  daysBetweenInclusive,
  elapsedDays,
  endOfMonth,
  getPreviousPeriod,
  monthKey,
  parseDate,
  shiftMonth,
  startOfMonth,
} from '../utils/dates.js';
import { percentChange, round2, sharePercent, summarizeTotals, toAmount } from '../utils/finance.js';
import { throwIfError } from '../utils/supabaseError.js';
import { getLargestExpenses } from './transaction.service.js';

async function rpc(supabase, fn, args) {
  const { data, error } = await supabase.rpc(fn, args);
  throwIfError(error, 'Failed to load analytics');
  return data ?? [];
}

export async function getPeriodTotals(supabase, startDate = null, endDate = null) {
  const [row] = await rpc(supabase, 'get_period_summary', { p_start: startDate, p_end: endDate });
  return {
    ...summarizeTotals(row?.total_income, row?.total_expenses),
    incomeCount: Number(row?.income_count ?? 0),
    expenseCount: Number(row?.expense_count ?? 0),
  };
}

/** Period totals plus the all-time balance. */
export async function getSummary(supabase, { startDate, endDate }) {
  const [period, allTime] = await Promise.all([
    getPeriodTotals(supabase, startDate, endDate),
    getPeriodTotals(supabase, null, null),
  ]);
  return {
    startDate,
    endDate,
    ...period,
    transactionCount: period.incomeCount + period.expenseCount,
    // Total Balance = all-time income - all-time expenses
    balance: allTime.savings,
    allTimeIncome: allTime.totalIncome,
    allTimeExpenses: allTime.totalExpenses,
  };
}

export async function getCategoryBreakdown(supabase, { startDate, endDate, type = 'expense' }) {
  const rows = await rpc(supabase, 'get_category_breakdown', { p_start: startDate, p_end: endDate, p_type: type });
  const total = round2(rows.reduce((s, r) => s + toAmount(r.total), 0));
  return {
    startDate,
    endDate,
    type,
    total,
    // Highest first (the SQL already orders this way; kept explicit so "top category" is always right).
    categories: rows
      .map((r) => ({
      categoryId: r.category_id,
      name: r.name,
      icon: r.icon,
      color: r.color,
      total: toAmount(r.total),
      transactionCount: Number(r.transaction_count),
      percentage: sharePercent(toAmount(r.total), total),
      }))
      .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)),
  };
}

export async function getMonthlyTotals(supabase, { startDate, endDate }) {
  const rows = await rpc(supabase, 'get_monthly_totals', { p_start: startDate, p_end: endDate });
  return rows.map((r) => {
    const t = summarizeTotals(r.total_income, r.total_expenses);
    return {
      month: monthKey(r.month_start),
      income: t.totalIncome,
      expenses: t.totalExpenses,
      savings: t.savings,
      savingsRate: t.savingsRate,
    };
  });
}

export async function getDailyTotals(supabase, { startDate, endDate }) {
  const rows = await rpc(supabase, 'get_daily_totals', { p_start: startDate, p_end: endDate });
  return rows.map((r) => ({
    date: String(r.day).slice(0, 10),
    income: toAmount(r.total_income),
    expenses: toAmount(r.total_expenses),
  }));
}

export async function getMonthly(supabase, range) {
  const months = await getMonthlyTotals(supabase, range);
  const totals = summarizeTotals(
    months.reduce((s, m) => s + m.income, 0),
    months.reduce((s, m) => s + m.expenses, 0),
  );
  return { startDate: range.startDate, endDate: range.endDate, months, totals };
}

/** Daily expense series, average daily spend, peak day and highest expense. */
export async function getTrends(supabase, userId, { startDate, endDate, today }) {
  const [daily, largest] = await Promise.all([
    getDailyTotals(supabase, { startDate, endDate }),
    getLargestExpenses(supabase, userId, { startDate, endDate, limit: 1 }),
  ]);
  const totalExpenses = round2(daily.reduce((s, d) => s + d.expenses, 0));
  const daysCounted = elapsedDays(startDate, endDate, today);
  const peakDay = daily.reduce((best, d) => (d.expenses > (best?.expenses ?? 0) ? d : best), null);

  return {
    startDate,
    endDate,
    daily,
    totalExpenses,
    daysCounted,
    averageDailyExpense: daysCounted ? round2(totalExpenses / daysCounted) : 0,
    peakDay,
    highestExpense: largest[0] ?? null,
  };
}

/** Current period vs the period immediately before it. */
export async function getComparison(supabase, { startDate, endDate }) {
  const previousRange = getPreviousPeriod(startDate, endDate);
  const [current, previous, currentCats, previousCats] = await Promise.all([
    getPeriodTotals(supabase, startDate, endDate),
    getPeriodTotals(supabase, previousRange.startDate, previousRange.endDate),
    getCategoryBreakdown(supabase, { startDate, endDate }),
    getCategoryBreakdown(supabase, previousRange),
  ]);

  const byId = new Map();
  for (const c of currentCats.categories) {
    byId.set(c.categoryId, { categoryId: c.categoryId, name: c.name, color: c.color, icon: c.icon, current: c.total, previous: 0 });
  }
  for (const c of previousCats.categories) {
    const entry = byId.get(c.categoryId) ?? { categoryId: c.categoryId, name: c.name, color: c.color, icon: c.icon, current: 0 };
    entry.previous = c.total;
    byId.set(c.categoryId, entry);
  }
  const categories = [...byId.values()]
    .map((c) => ({ ...c, change: round2(c.current - c.previous), changePercent: percentChange(c.current, c.previous) }))
    .sort((a, b) => b.current - a.current || b.previous - a.previous);

  return {
    current: { startDate, endDate, ...current },
    previous: { ...previousRange, ...previous },
    changes: {
      income: percentChange(current.totalIncome, previous.totalIncome),
      expenses: percentChange(current.totalExpenses, previous.totalExpenses),
      savings: percentChange(current.savings, previous.savings),
    },
    categories,
  };
}

/**
 * Dashboard chart data:
 *  - incomeExpense: daily points for ranges up to 62 days, monthly beyond
 *  - monthlyTrend: the 6 calendar months ending with endDate's month
 */
export async function getDashboardCharts(supabase, { startDate, endDate }) {
  const granularity = daysBetweenInclusive(startDate, endDate) <= 62 ? 'day' : 'month';
  const end = parseDate(endDate);
  const endY = end.getUTCFullYear();
  const endM = end.getUTCMonth() + 1;
  const trendStart = shiftMonth(endY, endM, -5);

  const [series, monthlyTrend] = await Promise.all([
    granularity === 'day' ? getDailyTotals(supabase, { startDate, endDate }) : getMonthlyTotals(supabase, { startDate, endDate }),
    getMonthlyTotals(supabase, { startDate: startOfMonth(trendStart.year, trendStart.month), endDate: endOfMonth(endY, endM) }),
  ]);

  return {
    granularity,
    incomeExpense: series.map((p) => ({ period: p.date ?? p.month, income: p.income, expenses: p.expenses })),
    monthlyTrend,
  };
}
