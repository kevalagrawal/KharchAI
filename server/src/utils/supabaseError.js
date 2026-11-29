import { ApiError } from './ApiError.js';

// Maps PostgREST / Postgres error codes to HTTP errors with safe messages.
// Messages raised by our own triggers/functions are intentionally user-facing.
const PG_CODE_MAP = {
  23505: [409, 'A record with these details already exists'],
  23503: [400, 'Referenced record does not exist or is still in use'],
  23514: [400, 'The data violates a validation rule'],
  '22P02': [400, 'Invalid input format'],
  22023: [400, 'Invalid parameter'],
  42501: [403, 'You do not have permission to perform this action'],
  P0002: [404, 'Resource not found'],
  PGRST116: [404, 'Resource not found'],
};

const OWN_MESSAGE_CODES = new Set(['23514', '22023', 'P0002', '42501', '23503']);

// undefined column / table / function, and PostgREST "not in schema cache"
const SCHEMA_OUT_OF_DATE = new Set(['42703', '42P01', '42883', 'PGRST202', 'PGRST204', 'PGRST205']);

export function toApiError(error, fallbackMessage = 'Database request failed') {
  if (!error) return null;
  const code = error.code ? String(error.code) : undefined;
  const mapped = code && PG_CODE_MAP[code];
  if (mapped) {
    const [status, defaultMessage] = mapped;
    // Messages from our own RAISE EXCEPTION calls are short and safe to show.
    const isOwnMessage = OWN_MESSAGE_CODES.has(code) && error.message && !/violates|constraint|relation/i.test(error.message);
    return new ApiError(status, isOwnMessage ? error.message : defaultMessage, { error: `db:${code}` });
  }
  // A column / table / function the code expects doesn't exist: the database
  // is behind the code (a migration hasn't been run). Say so plainly.
  if (SCHEMA_OUT_OF_DATE.has(code)) {
    console.error(`[db] Schema out of date (${code}): ${error.message}. Run the latest file in server/supabase/migrations.`);
    return new ApiError(500, 'The database needs a recent update. Run the latest SQL migration (server/supabase/migrations) in the Supabase SQL Editor.', {
      error: `db:${code}: ${error.message}`,
    });
  }
  // JWT expired/invalid surfaced by PostgREST
  if (code === 'PGRST301' || code === 'PGRST303') {
    return ApiError.unauthorized('Your session has expired. Please sign in again.', { error: `db:${code}` });
  }
  return new ApiError(500, fallbackMessage, { error: code ? `db:${code}` : 'db:unknown' });
}

/** Throw an ApiError if a Supabase call returned an error. */
export function throwIfError(error, fallbackMessage) {
  if (error) throw toApiError(error, fallbackMessage);
}
