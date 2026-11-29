// Shared mocks for API tests. Import this module BEFORE importing the app.
import { vi } from 'vitest';
import { createMockSupabase } from './mockSupabase.js';

export const ALICE = { id: '8c1b2a2e-2f43-4a4b-9a0e-0b0c6a1f0001', email: 'alice@example.com' };
export const BOB = { id: '8c1b2a2e-2f43-4a4b-9a0e-0b0c6a1f0002', email: 'bob@example.com' };

export const db = createMockSupabase();

const TOKENS = { 'token-alice': ALICE, 'token-bob': BOB };

export const getUser = vi.fn(async (token) => {
  const user = TOKENS[token];
  if (!user) return { data: { user: null }, error: { message: 'invalid JWT', status: 401 } };
  return { data: { user: { ...user, user_metadata: {} } }, error: null };
});

export const createUserClient = vi.fn(() => db.client);

vi.mock('../../src/config/supabase.js', () => ({
  authClient: { auth: { getUser: (...args) => getUser(...args) } },
  createUserClient: (...args) => createUserClient(...args),
}));

export const auth = (who = 'alice') => ({ Authorization: `Bearer token-${who}` });
