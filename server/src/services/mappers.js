// Convert snake_case database rows into the camelCase API shape.
import { toAmount } from '../utils/finance.js';

export function mapCategory(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    icon: row.icon,
    color: row.color,
    isDefault: row.is_default,
    ...(row.created_at !== undefined && { createdAt: row.created_at }),
  };
}

export function mapTransaction(row) {
  if (!row) return null;
  return {
    id: row.id,
    amount: toAmount(row.amount),
    type: row.type,
    description: row.description,
    transactionDate: row.transaction_date,
    paymentMethod: row.payment_method,
    categoryId: row.category?.id ?? row.category_id ?? null,
    category: mapCategory(row.category),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapProfile(row) {
  if (!row) return null;
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    currency: row.currency,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
