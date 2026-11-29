import { z } from 'zod';
import { daysBetweenInclusive, isValidDateString } from '../utils/dates.js';

export const TRANSACTION_TYPES = ['income', 'expense'];
export const PAYMENT_METHODS = ['cash', 'credit_card', 'debit_card', 'upi', 'bank_transfer', 'wallet', 'other'];

export const uuid = z.guid({ message: 'Invalid id' });
export const dateString = z.string().refine(isValidDateString, { message: 'Dates must be valid YYYY-MM-DD values' });
export const transactionType = z.enum(TRANSACTION_TYPES, { message: 'Type must be "income" or "expense"' });

/** Treat empty query-string values (`?type=`) as absent. */
export const optionalQuery = (schema) =>
  z.preprocess((v) => (v === '' || v === null ? undefined : v), schema.optional());

export const amount = z.coerce
  .number({ message: 'Amount must be a number' })
  .refine(Number.isFinite, { message: 'Amount must be a number' })
  .refine((v) => v > 0, { message: 'Amount must be greater than 0' })
  .refine((v) => v < 1e12, { message: 'Amount is too large' })
  .refine((v) => Math.abs(Math.round(v * 100) - v * 100) < 1e-6, {
    message: 'Amount can have at most 2 decimal places',
  });

export const idParams = z.object({ id: uuid });

export const MAX_RANGE_DAYS = 3660; // ~10 years

/** Required start/end date range plus the client's local "today". */
export function dateRangeSchema(extraShape = {}, { maxDays = MAX_RANGE_DAYS } = {}) {
  return z
    .object({
      startDate: dateString,
      endDate: dateString,
      today: optionalQuery(dateString),
      ...extraShape,
    })
    .refine((d) => d.endDate >= d.startDate, { message: 'endDate must be on or after startDate', path: ['endDate'] })
    .refine((d) => d.endDate < d.startDate || daysBetweenInclusive(d.startDate, d.endDate) <= maxDays, {
      message: `Date range cannot exceed ${maxDays} days`,
      path: ['endDate'],
    });
}
