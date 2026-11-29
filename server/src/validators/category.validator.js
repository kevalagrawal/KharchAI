import { z } from 'zod';
import { optionalQuery, transactionType, uuid } from './common.js';

const name = z.string().trim().min(1, 'Name is required').max(50, 'Name must be 50 characters or fewer');
const icon = z.string().regex(/^[a-z0-9-]{1,40}$/, 'Invalid icon name');
const color = z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a hex value like #3b82f6');

export const listCategoriesQuery = z.object({
  type: optionalQuery(transactionType),
});

export const createCategorySchema = z.object({
  name,
  type: transactionType,
  icon: icon.default('tag'),
  color: color.default('#64748b'),
});

// Type is intentionally not editable: transactions depend on it.
export const updateCategorySchema = z
  .object({ name, icon, color })
  .partial()
  .refine((d) => Object.keys(d).length > 0, { message: 'Provide at least one field to update' });

export const deleteCategoryQuery = z.object({
  reassignTo: optionalQuery(uuid),
});
