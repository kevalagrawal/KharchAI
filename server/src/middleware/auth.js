import { createHash } from 'node:crypto';
import { authClient, createUserClient } from '../config/supabase.js';
import { ApiError } from '../utils/ApiError.js';

// Short-lived cache of verified tokens so parallel dashboard requests don't
// each round-trip to Supabase Auth. Keyed by a hash, never the raw token.
const CACHE_TTL_MS = 30_000;
const CACHE_MAX = 1000;
const tokenCache = new Map();

function cacheKey(token) {
  return createHash('sha256').update(token).digest('hex');
}

function getCached(key) {
  const hit = tokenCache.get(key);
  if (!hit) return null;
  if (hit.expiresAt < Date.now()) {
    tokenCache.delete(key);
    return null;
  }
  return hit.user;
}

function setCached(key, user) {
  if (tokenCache.size >= CACHE_MAX) tokenCache.delete(tokenCache.keys().next().value);
  tokenCache.set(key, { user, expiresAt: Date.now() + CACHE_TTL_MS });
}

export function clearAuthCache() {
  tokenCache.clear();
}

/**
 * Verifies the Supabase access token from the Authorization header.
 * Sets req.user (id/email from the verified token — never from the client)
 * and req.supabase (a client that runs queries as this user under RLS).
 */
export async function authenticate(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return next(ApiError.unauthorized('Missing or malformed Authorization header'));
  }

  const key = cacheKey(token);
  let user = getCached(key);

  if (!user) {
    let result;
    try {
      result = await authClient.auth.getUser(token);
    } catch {
      return next(new ApiError(503, 'Authentication service is unavailable. Please try again.', { error: 'auth:unreachable' }));
    }
    const { data, error } = result;
    if (error || !data?.user) {
      return next(ApiError.unauthorized('Invalid or expired session. Please sign in again.', { error: 'auth:invalid_token' }));
    }
    user = { id: data.user.id, email: data.user.email, fullName: data.user.user_metadata?.full_name ?? null };
    setCached(key, user);
  }

  req.user = user;
  req.supabase = createUserClient(token);
  return next();
}
