import { ApiError } from '../utils/ApiError.js';
import { throwIfError } from '../utils/supabaseError.js';
import { findVisibleCategory } from './category.service.js';
import { mapTransaction } from './mappers.js';

export const TRANSACTION_SELECT =
  'id, amount, type, description, transaction_date, payment_method, created_at, updated_at, category:categories(id, name, type, icon, color, is_default)';

function escapeLike(value) {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

async function assertCategoryUsable(supabase, categoryId, type) {
  const category = await findVisibleCategory(supabase, categoryId);
  if (!category) throw ApiError.badRequest('Selected category does not exist');
  if (category.type !== type) {
    throw ApiError.badRequest(`"${category.name}" is an ${category.type} category and cannot be used for ${type} transactions`);
  }
}

function applyFilters(query, userId, filters) {
  let q = query.eq('user_id', userId); // defense in depth on top of RLS
  if (filters.type) q = q.eq('type', filters.type);
  if (filters.categoryId) q = q.eq('category_id', filters.categoryId);
  if (filters.paymentMethod) q = q.eq('payment_method', filters.paymentMethod);
  if (filters.startDate) q = q.gte('transaction_date', filters.startDate);
  if (filters.endDate) q = q.lte('transaction_date', filters.endDate);
  if (filters.search) q = q.ilike('description', `%${escapeLike(filters.search)}%`);
  return q;
}

export async function listTransactions(supabase, userId, filters) {
  const { page, limit, sortBy, sortOrder } = filters;
  const from = (page - 1) * limit;

  let query = applyFilters(supabase.from('transactions').select(TRANSACTION_SELECT, { count: 'exact' }), userId, filters)
    .order(sortBy, { ascending: sortOrder === 'asc' });
  if (sortBy !== 'created_at') query = query.order('created_at', { ascending: false });
  query = query.range(from, from + limit - 1);

  const { data, error, count } = await query;

  // Requested page is past the end: return an empty page with the real total.
  if (error?.code === 'PGRST103') {
    const { count: total, error: countError } = await applyFilters(
      supabase.from('transactions').select('id', { count: 'exact', head: true }),
      userId,
      filters,
    );
    throwIfError(countError, 'Failed to load transactions');
    return { items: [], pagination: buildPagination(page, limit, total ?? 0) };
  }
  throwIfError(error, 'Failed to load transactions');

  return { items: data.map(mapTransaction), pagination: buildPagination(page, limit, count ?? 0) };
}

function buildPagination(page, limit, total) {
  return { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export async function getTransaction(supabase, userId, id) {
  const { data, error } = await supabase
    .from('transactions')
    .select(TRANSACTION_SELECT)
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle();
  throwIfError(error, 'Failed to load transaction');
  if (!data) throw ApiError.notFound('Transaction not found');
  return mapTransaction(data);
}

export async function createTransaction(supabase, userId, input) {
  await assertCategoryUsable(supabase, input.categoryId, input.type);
  const { data, error } = await supabase
    .from('transactions')
    .insert({
      user_id: userId, // always the verified user, never client input
      category_id: input.categoryId,
      amount: input.amount,
      type: input.type,
      description: input.description,
      transaction_date: input.transactionDate,
      payment_method: input.paymentMethod,
    })
    .select(TRANSACTION_SELECT)
    .single();
  throwIfError(error, 'Failed to create transaction');
  return mapTransaction(data);
}

export async function updateTransaction(supabase, userId, id, input) {
  const existing = await getTransaction(supabase, userId, id);
  const nextType = input.type ?? existing.type;
  const nextCategory = input.categoryId ?? existing.categoryId;
  if (input.type !== undefined || input.categoryId !== undefined) {
    await assertCategoryUsable(supabase, nextCategory, nextType);
  }

  const patch = {};
  if (input.amount !== undefined) patch.amount = input.amount;
  if (input.type !== undefined) patch.type = input.type;
  if (input.categoryId !== undefined) patch.category_id = input.categoryId;
  if (input.description !== undefined) patch.description = input.description;
  if (input.transactionDate !== undefined) patch.transaction_date = input.transactionDate;
  if (input.paymentMethod !== undefined) patch.payment_method = input.paymentMethod;

  const { data, error } = await supabase
    .from('transactions')
    .update(patch)
    .eq('id', id)
    .eq('user_id', userId)
    .select(TRANSACTION_SELECT)
    .maybeSingle();
  throwIfError(error, 'Failed to update transaction');
  if (!data) throw ApiError.notFound('Transaction not found');
  return mapTransaction(data);
}

export async function deleteTransaction(supabase, userId, id) {
  const { data, error } = await supabase
    .from('transactions')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)
    .select('id');
  throwIfError(error, 'Failed to delete transaction');
  if (!data?.length) throw ApiError.notFound('Transaction not found');
  return { id };
}

export async function getRecentTransactions(supabase, userId, limit) {
  const { data, error } = await supabase
    .from('transactions')
    .select(TRANSACTION_SELECT)
    .eq('user_id', userId)
    .order('transaction_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit);
  throwIfError(error, 'Failed to load recent transactions');
  return data.map(mapTransaction);
}

/** Largest expenses in a range (used by analytics and AI context). */
export async function getLargestExpenses(supabase, userId, { startDate, endDate, limit = 1 }) {
  let query = supabase
    .from('transactions')
    .select(TRANSACTION_SELECT)
    .eq('user_id', userId)
    .eq('type', 'expense')
    .order('amount', { ascending: false })
    .order('transaction_date', { ascending: false })
    .limit(limit);
  if (startDate) query = query.gte('transaction_date', startDate);
  if (endDate) query = query.lte('transaction_date', endDate);
  const { data, error } = await query;
  throwIfError(error, 'Failed to load expenses');
  return data.map(mapTransaction);
}
