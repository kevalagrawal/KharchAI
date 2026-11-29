// Pure financial calculations. Postgres returns NUMERIC as strings; convert
// with toAmount() and round to 2 decimals to avoid float artefacts.

export function toAmount(value) {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? round2(n) : 0;
}

export function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** Savings rate in percent, or null when there is no income to compare. */
export function savingsRate(income, expenses) {
  if (!income || income <= 0) return null;
  return round2(((income - expenses) / income) * 100);
}

/** Percentage change from previous to current; null when previous is 0. */
export function percentChange(current, previous) {
  if (!previous) return null;
  return round2(((current - previous) / Math.abs(previous)) * 100);
}

export function sharePercent(part, total) {
  if (!total) return 0;
  return round2((part / total) * 100);
}

/**
 * Budget warning level.
 *  < 70%   normal
 *  70–89%  approaching
 *  90–99%  critical (almost exhausted)
 *  >= 100% exceeded
 */
export function budgetStatus(percentUsed) {
  if (percentUsed >= 100) return 'exceeded';
  if (percentUsed >= 90) return 'critical';
  if (percentUsed >= 70) return 'approaching';
  return 'normal';
}

export function buildBudgetUsage(amount, spent) {
  const budget = toAmount(amount);
  const used = toAmount(spent);
  const percentUsed = budget > 0 ? round2((used / budget) * 100) : 0;
  return {
    amount: budget,
    spent: used,
    remaining: round2(budget - used),
    percentUsed,
    status: budgetStatus(percentUsed),
  };
}

export function summarizeTotals(income, expenses) {
  const inc = toAmount(income);
  const exp = toAmount(expenses);
  return {
    totalIncome: inc,
    totalExpenses: exp,
    savings: round2(inc - exp),
    savingsRate: savingsRate(inc, exp),
  };
}
