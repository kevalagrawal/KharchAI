import { throwIfError } from '../utils/supabaseError.js';
import { mapProfile } from './mappers.js';

const COLUMNS = 'id, full_name, email, currency, created_at, updated_at';

export async function getProfile(supabase, user) {
  const { data, error } = await supabase.from('profiles').select(COLUMNS).eq('id', user.id).maybeSingle();
  throwIfError(error, 'Failed to load profile');
  if (data) return mapProfile(data);

  // The signup trigger normally creates this row; self-heal if it is missing.
  const { data: created, error: insertError } = await supabase
    .from('profiles')
    .insert({ id: user.id, email: user.email, full_name: user.fullName })
    .select(COLUMNS)
    .single();
  throwIfError(insertError, 'Failed to create profile');
  return mapProfile(created);
}

export async function updateProfile(supabase, user, { fullName, currency }) {
  await getProfile(supabase, user); // ensure the row exists
  const patch = {};
  if (fullName !== undefined) patch.full_name = fullName || null;
  if (currency !== undefined) patch.currency = currency;

  const { data, error } = await supabase.from('profiles').update(patch).eq('id', user.id).select(COLUMNS).single();
  throwIfError(error, 'Failed to update profile');
  return mapProfile(data);
}
