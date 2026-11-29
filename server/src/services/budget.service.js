import { ApiError } from '../utils/ApiError.js';
import { endOfMonth, startOfMonth } from '../utils/dates.js';
import { buildBudgetUsage, round2, toAmount } from '../utils/finance.js';
import { throwIfError } from '../utils/supabaseError.js';
import { findVisibleCategory } from './category.service.js';
import { mapCategory } from './mappers.js';

const COLUMNS = 'id, category_id, label, amount, month, year, created_at, updated_at, category:categories(id, name, type, icon, color, is_default)';

/** The generic "Other" category needs a description of what the budget is for. */
export const isOtherCategory = (category) => Boolean(category) && /^other$/i.test(String(category.name).trim());

const LABEL_REQUIRED = 'Tell us what this "Other" budget is for (e.g. Gym membership).';

/** "Other · Gym membership" style display name for alerts and AI context. */
export function budgetDisplayName(b) {
  if (!b.category) return 'Overall budget';
  return b.label ? `${b.category.name} · ${b.label}` : b.category.name;
}

function mapBudget(row) {
  return {
    id: row.id,
    categoryId: row.category_id,
    category: mapCategory(row.category),
    label: row.label ?? null,
    amount: toAmount(row.amount),
    month: row.month,
    year: row.year,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listBudgets(supabase, userId, { month, year }) {
  const { data, error } = await supabase
    .from('budgets')
    .select(COLUMNS)
    .eq('user_id', userId)
    .eq('month', month)
    .eq('year', year)
    .order('category_id', { ascending: true, nullsFirst: true });
  throwIfError(error, 'Failed to load budgets');
  return data.map(mapBudget);
}

/**
 * Budget utilisation for a calendar month.
 * The overall budget is measured against ALL expenses in the month; each
 * category budget against that category's expenses only. They are reported
 * separately and never summed together, so nothing is double-counted.
 */
export async function getBudgetSummary(supabase, { month, year }) {
  const [budgetsRes, totalsRes] = await Promise.all([
    supabase.rpc('get_budget_summary', { p_month: month, p_year: year }),
    supabase.rpc('get_period_summary', { p_start: startOfMonth(year, month), p_end: endOfMonth(year, month) }),
  ]);
  throwIfError(budgetsRes.error, 'Failed to load budget summary');
  throwIfError(totalsRes.error, 'Failed to load budget summary');

  const budgets = (budgetsRes.data ?? []).map((row) => ({
    id: row.budget_id,
    categoryId: row.category_id,
    category: row.category_id
      ? { id: row.category_id, name: row.category_name, icon: row.category_icon, color: row.category_color }
      : null,
    label: row.label ?? null,
    month,
    year,
    ...buildBudgetUsage(row.amount, row.spent),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  const overall = budgets.find((b) => !b.categoryId) ?? null;
  // "Other" sorts last so specific categories come first.
  const categoryBudgets = budgets
    .filter((b) => b.categoryId)
    .sort((a, b) => Number(isOtherCategory(a.category)) - Number(isOtherCategory(b.category)));
  const totalSpent = toAmount(totalsRes.data?.[0]?.total_expenses);
  const categoryBudgetTotal = round2(categoryBudgets.reduce((s, b) => s + b.amount, 0));
  const categoryBudgetSpent = round2(categoryBudgets.reduce((s, b) => s + b.spent, 0));

  return {
    month,
    year,
    overall,
    categoryBudgets,
    totals: {
      totalSpent,
      categoryBudgetTotal,
      categoryBudgetSpent,
      // Expenses in categories that have no category budget this month.
      unbudgetedSpent: round2(Math.max(0, totalSpent - categoryBudgetSpent)),
    },
    alerts: budgets
      .filter((b) => b.status !== 'normal')
      .map((b) => ({ id: b.id, name: budgetDisplayName(b), status: b.status, percentUsed: b.percentUsed })),
  };
}

export async function createBudget(supabase, userId, { amount, month, year, categoryId, label }) {
  if (categoryId) {
    const category = await findVisibleCategory(supabase, categoryId);
    if (!category) throw ApiError.badRequest('Selected category does not exist');
    if (category.type !== 'expense') throw ApiError.badRequest('Budgets can only be set for expense categories');
    if (isOtherCategory(category) && !label) throw ApiError.badRequest(LABEL_REQUIRED);
  }

  const { data, error } = await supabase
    .from('budgets')
    .insert({ user_id: userId, category_id: categoryId, amount, month, year, label: label || null })
    .select(COLUMNS)
    .single();
  if (error?.code === '23505') {
    throw ApiError.conflict(
      categoryId
        ? 'A budget for this category already exists for that month. Edit it instead.'
        : 'An overall budget already exists for that month. Edit it instead.',
      { error: 'db:23505' },
    );
  }
  throwIfError(error, 'Failed to create budget');
  return mapBudget(data);
}

export async function updateBudget(supabase, userId, id, { amount, label }) {
  const patch = {};
  if (amount !== undefined) patch.amount = amount;
  if (label !== undefined) {
    // Clearing the label is not allowed on an "Other" budget.
    if (!label) {
      const { data: existing, error: loadError } = await supabase
        .from('budgets')
        .select(COLUMNS)
        .eq('id', id)
        .eq('user_id', userId)
        .maybeSingle();
      throwIfError(loadError, 'Failed to load budget');
      if (!existing) throw ApiError.notFound('Budget not found');
      if (isOtherCategory(existing.category)) throw ApiError.badRequest(LABEL_REQUIRED);
    }
    patch.label = label || null;
  }

  const { data, error } = await supabase
    .from('budgets')
    .update(patch)
    .eq('id', id)
    .eq('user_id', userId)
    .select(COLUMNS)
    .maybeSingle();
  throwIfError(error, 'Failed to update budget');
  if (!data) throw ApiError.notFound('Budget not found');
  return mapBudget(data);
}

export async function deleteBudget(supabase, userId, id) {
  const { data, error } = await supabase.from('budgets').delete().eq('id', id).eq('user_id', userId).select('id');
  throwIfError(error, 'Failed to delete budget');
  if (!data?.length) throw ApiError.notFound('Budget not found');
  return { id };
}
