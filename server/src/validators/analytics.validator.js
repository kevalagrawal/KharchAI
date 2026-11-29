import { z } from 'zod';
import { dateRangeSchema, optionalQuery, transactionType } from './common.js';

export const rangeQuery = dateRangeSchema();

export const categoriesQuery = dateRangeSchema({
  type: optionalQuery(transactionType).default('expense'),
});

// Daily series are capped at ~2 years to keep payloads reasonable.
export const trendsQuery = dateRangeSchema({}, { maxDays: 731 });

export const recentTransactionsQuery = z.object({
  limit: optionalQuery(z.coerce.number().int().min(1).max(20)).default(5),
});
