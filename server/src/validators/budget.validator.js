import { z } from 'zod';
import { amount, uuid } from './common.js';

const month = z.coerce.number().int().min(1, 'Month must be 1-12').max(12, 'Month must be 1-12');
const year = z.coerce.number().int().min(2000, 'Year must be 2000-2100').max(2100, 'Year must be 2000-2100');
// What the budget is for (required by the service when the category is "Other").
const label = z
  .string()
  .trim()
  .max(60, 'Description must be 60 characters or fewer')
  .nullable()
  .optional()
  .transform((v) => (v ? v : v === undefined ? undefined : null));

export const budgetPeriodQuery = z.object({ month, year });

export const createBudgetSchema = z.object({
  amount,
  month,
  year,
  // null/omitted = overall monthly budget
  categoryId: uuid.nullable().optional().default(null),
  label,
});

export const updateBudgetSchema = z
  .object({ amount: amount.optional(), label })
  .refine((d) => d.amount !== undefined || d.label !== undefined, { message: 'Provide an amount or description to update' });
