import { ApiError } from '../utils/ApiError.js';
import { throwIfError } from '../utils/supabaseError.js';
import { mapCategory } from './mappers.js';

const COLUMNS = 'id, user_id, name, type, icon, color, is_default, created_at';

/** Lists system + own categories with how many of the user's transactions use each. */
export async function listCategories(supabase, { type } = {}) {
  let query = supabase
    .from('categories')
    .select(`${COLUMNS}, transactions(count)`)
    .order('type', { ascending: true })
    .order('is_default', { ascending: false })
    .order('name', { ascending: true });
  if (type) query = query.eq('type', type);

  const { data, error } = await query;
  throwIfError(error, 'Failed to load categories');
  return data.map((row) => ({
    ...mapCategory(row),
    transactionCount: row.transactions?.[0]?.count ?? 0,
  }));
}

/** Returns a category visible to the user (system or own), or null. */
export async function findVisibleCategory(supabase, id) {
  const { data, error } = await supabase.from('categories').select(COLUMNS).eq('id', id).maybeSingle();
  throwIfError(error, 'Failed to load category');
  return data;
}

async function assertNameAvailable(supabase, name, type, excludeId) {
  // Case-insensitive match against system categories and the user's own (RLS).
  const escaped = name.replace(/[\\%_]/g, (c) => `\\${c}`);
  let query = supabase.from('categories').select('id').eq('type', type).ilike('name', escaped);
  if (excludeId) query = query.neq('id', excludeId);
  const { data, error } = await query;
  throwIfError(error, 'Failed to validate category name');
  if (data.length) throw ApiError.conflict(`A ${type} category named "${name}" already exists`);
}

async function getOwnCategory(supabase, userId, id) {
  const row = await findVisibleCategory(supabase, id);
  if (!row) throw ApiError.notFound('Category not found');
  if (row.is_default || row.user_id !== userId) {
    throw ApiError.forbidden('Default categories cannot be modified or deleted');
  }
  return row;
}

export async function createCategory(supabase, userId, input) {
  await assertNameAvailable(supabase, input.name, input.type);
  const { data, error } = await supabase
    .from('categories')
    .insert({ user_id: userId, name: input.name, type: input.type, icon: input.icon, color: input.color, is_default: false })
    .select(COLUMNS)
    .single();
  throwIfError(error, 'Failed to create category');
  return { ...mapCategory(data), transactionCount: 0 };
}

export async function updateCategory(supabase, userId, id, input) {
  const existing = await getOwnCategory(supabase, userId, id);
  if (input.name && input.name.toLowerCase() !== existing.name.toLowerCase()) {
    await assertNameAvailable(supabase, input.name, existing.type, id);
  }
  const { data, error } = await supabase
    .from('categories')
    .update(input)
    .eq('id', id)
    .eq('user_id', userId)
    .select(COLUMNS)
    .single();
  throwIfError(error, 'Failed to update category');
  return mapCategory(data);
}

/**
 * Deletes a custom category. If transactions reference it, the caller must
 * pass reassignTo (a category of the same type); transactions are moved
 * atomically in the database before deletion.
 */
export async function deleteCategory(supabase, userId, id, { reassignTo } = {}) {
  await getOwnCategory(supabase, userId, id);

  const { count, error: countError } = await supabase
    .from('transactions')
    .select('id', { count: 'exact', head: true })
    .eq('category_id', id);
  throwIfError(countError, 'Failed to check category usage');

  if (count > 0 && !reassignTo) {
    throw ApiError.conflict(
      `This category is used by ${count} transaction${count === 1 ? '' : 's'}. Choose a category to move them to before deleting.`,
      { error: 'category_in_use', details: { transactionCount: count } },
    );
  }

  if (reassignTo) {
    const { data, error } = await supabase.rpc('reassign_and_delete_category', {
      p_category_id: id,
      p_target_category_id: reassignTo,
    });
    throwIfError(error, 'Failed to reassign and delete category');
    return { id, reassignedTransactions: Number(data ?? 0) };
  }

  const { error } = await supabase.from('categories').delete().eq('id', id).eq('user_id', userId);
  throwIfError(error, 'Failed to delete category');
  return { id, reassignedTransactions: 0 };
}
