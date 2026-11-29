// Builds the compact, aggregated financial context sent to the LLM.
// Everything is computed by SQL functions under the user's RLS session —
// the model never sees raw tables, credentials, or other users' data.
import { endOfMonth, formatDate, getPreviousPeriod, parseDate, shiftMonth, startOfMonth } from '../../utils/dates.js';
import { percentChange, round2 } from '../../utils/finance.js';
import { getCategoryBreakdown, getMonthlyTotals, getPeriodTotals } from '../analytics.service.js';
import { budgetDisplayName, getBudgetSummary } from '../budget.service.js';
import { getLargestExpenses } from '../transaction.service.js';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function monthLabel(year, month) {
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

async function periodDetails(supabase, userId, { label, startDate, endDate }) {
  const [totals, breakdown, largest] = await Promise.all([
    getPeriodTotals(supabase, startDate, endDate),
    getCategoryBreakdown(supabase, { startDate, endDate, type: 'expense' }),
    getLargestExpenses(supabase, userId, { startDate, endDate, limit: 5 }),
  ]);
  return {
    label,
    startDate,
    endDate,
    income: totals.totalIncome,
    expenses: totals.totalExpenses,
    savings: totals.savings,
    savingsRate: totals.savingsRate,
    incomeTransactions: totals.incomeCount,
    expenseTransactions: totals.expenseCount,
    expenseByCategory: breakdown.categories.slice(0, 12).map((c) => ({
      category: c.name,
      amount: c.total,
      sharePercent: c.percentage,
      transactions: c.transactionCount,
    })),
    largestExpenses: largest.map((t) => ({
      date: t.transactionDate,
      description: t.description ? t.description.slice(0, 80) : '(no description)',
      category: t.category?.name ?? 'Unknown',
      amount: t.amount,
    })),
  };
}

/**
 * @param {object} opts
 * @param {string} [opts.today] the user's local date (YYYY-MM-DD)
 * @param {string} [opts.startDate] optional focus period start
 * @param {string} [opts.endDate] optional focus period end
 * @param {string} opts.currency
 */
export async function buildFinancialContext(supabase, userId, { today, startDate, endDate, currency }) {
  const todayStr = today || formatDate(new Date());
  const d = parseDate(todayStr);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const prev = shiftMonth(year, month, -1);
  const historyStart = shiftMonth(year, month, -5);

  const thisMonthRange = { label: `This month (${monthLabel(year, month)})`, startDate: startOfMonth(year, month), endDate: endOfMonth(year, month) };
  const lastMonthRange = {
    label: `Last month (${monthLabel(prev.year, prev.month)})`,
    startDate: startOfMonth(prev.year, prev.month),
    endDate: endOfMonth(prev.year, prev.month),
  };
  const ytdRange = { label: `Year to date (${year})`, startDate: `${year}-01-01`, endDate: todayStr };
  const hasCustomFocus = Boolean(startDate && endDate);
  const isFocusThisMonth = !hasCustomFocus || (startDate === thisMonthRange.startDate && endDate === thisMonthRange.endDate);

  const [thisMonth, lastMonth, yearToDate, allTime, history, budgets, customFocus] = await Promise.all([
    periodDetails(supabase, userId, thisMonthRange),
    periodDetails(supabase, userId, lastMonthRange),
    periodDetails(supabase, userId, ytdRange),
    getPeriodTotals(supabase, null, null),
    getMonthlyTotals(supabase, { startDate: startOfMonth(historyStart.year, historyStart.month), endDate: endOfMonth(year, month) }),
    getBudgetSummary(supabase, { month, year }),
    isFocusThisMonth ? null : periodDetails(supabase, userId, { label: `Selected period (${startDate} to ${endDate})`, startDate, endDate }),
  ]);

  const focusPeriod = customFocus ?? thisMonth;
  const trends = await buildCategoryTrends(supabase, focusPeriod);
  const budgetRows = [budgets.overall, ...budgets.categoryBudgets].filter(Boolean).map((b) => ({
    budget: b.category ? budgetDisplayName(b) : 'Overall monthly budget',
    amount: b.amount,
    spent: b.spent,
    remaining: b.remaining,
    percentUsed: b.percentUsed,
    status: b.status,
  }));

  const data = {
    currency,
    today: todayStr,
    focusPeriod,
    // Computed from the database, so the model never has to guess these.
    highestCategoryInFocus: trends.highest ?? 'No expenses in focus period',
    focusCategoryTrends: trends.rows,
    priorPeriodsWithExpenses: trends.priorPeriodsWithData,
    thisMonth: isFocusThisMonth ? '(same as focusPeriod)' : thisMonth,
    lastMonth,
    yearToDate,
    monthlyHistory: history,
    budgetsThisMonth: budgetRows.length ? budgetRows : 'No budgets set for this month',
    allTime: {
      income: allTime.totalIncome,
      expenses: allTime.totalExpenses,
      balance: allTime.savings,
      transactions: allTime.incomeCount + allTime.expenseCount,
    },
  };

  return {
    data,
    focus: { label: focusPeriod.label, startDate: focusPeriod.startDate, endDate: focusPeriod.endDate },
    hasData: allTime.incomeCount + allTime.expenseCount > 0,
    focusHasData: focusPeriod.incomeTransactions + focusPeriod.expenseTransactions > 0,
    highestCategory: trends.highest,
  };
}

/**
 * Per-category spending in the focus period vs the previous period and the
 * average of the 3 periods before it — the basis for "unusual or increasing"
 * expense detection. Periods follow getPreviousPeriod (calendar months stay
 * calendar months).
 */
async function buildCategoryTrends(supabase, focus) {
  const prior = [];
  let cursor = { startDate: focus.startDate, endDate: focus.endDate };
  for (let i = 0; i < 3; i += 1) {
    cursor = getPreviousPeriod(cursor.startDate, cursor.endDate);
    prior.push(cursor);
  }
  const breakdowns = await Promise.all(prior.map((r) => getCategoryBreakdown(supabase, { ...r, type: 'expense' })));
  const priorPeriodsWithData = breakdowns.filter((b) => b.total > 0).length;
  const totalsFor = (b) => new Map(b.categories.map((c) => [c.name, c.total]));
  const priorMaps = breakdowns.map(totalsFor);

  const names = new Set([...focus.expenseByCategory.map((c) => c.category), ...priorMaps[0].keys()]);
  const currentMap = new Map(focus.expenseByCategory.map((c) => [c.category, c.amount]));
  const rows = [...names]
    .map((name) => {
      const current = currentMap.get(name) ?? 0;
      const previous = priorMaps[0].get(name) ?? 0;
      const avgPrior3 = round2(priorMaps.reduce((s, m) => s + (m.get(name) ?? 0), 0) / 3);
      return {
        category: name,
        current,
        previousPeriod: previous,
        averageOfPrior3Periods: avgPrior3,
        changeVsPreviousPercent: percentChange(current, previous),
        changeVsAveragePercent: percentChange(current, avgPrior3),
      };
    })
    .sort((a, b) => b.current - a.current)
    .slice(0, 12);

  const top = focus.expenseByCategory[0];
  return {
    rows,
    priorPeriodsWithData,
    highest: top ? { name: top.category, amount: top.amount, sharePercent: top.sharePercent } : null,
  };
}
