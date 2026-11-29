import { createClient } from '@supabase/supabase-js';
import { config } from './env.js';

const serverAuthOptions = {
  persistSession: false,
  autoRefreshToken: false,
  detectSessionInUrl: false,
};

/** Shared client used only to verify access tokens with Supabase Auth. */
export const authClient = createClient(config.supabase.url, config.supabase.anonKey, {
  auth: serverAuthOptions,
});

/**
 * A client that acts as the signed-in user: every query carries the user's
 * JWT, so Postgres Row Level Security scopes all reads and writes to them.
 */
export function createUserClient(accessToken) {
  return createClient(config.supabase.url, config.supabase.anonKey, {
    auth: serverAuthOptions,
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}
