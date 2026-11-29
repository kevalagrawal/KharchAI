import { z } from 'zod';
import { amount, dateString, optionalQuery, PAYMENT_METHODS, transactionType, uuid } from './common.js';

const paymentMethod = z.enum(PAYMENT_METHODS, { message: 'Invalid payment method' });

const transactionFields = {
  amount,
  type: transactionType,
  categoryId: uuid,
  description: z.string().trim().max(255, 'Description must be 255 characters or fewer'),
  transactionDate: dateString,
  paymentMethod,
};

export const createTransactionSchema = z.object({
  ...transactionFields,
  description: transactionFields.description.default(''),
  paymentMethod: paymentMethod.default('other'),
});

export const updateTransactionSchema = z
  .object(transactionFields)
  .partial()
  .refine((d) => Object.keys(d).length > 0, { message: 'Provide at least one field to update' });

export const listTransactionsQuery = z
  .object({
    page: optionalQuery(z.coerce.number().int().min(1)).default(1),
    limit: optionalQuery(z.coerce.number().int().min(1).max(100)).default(10),
    search: optionalQuery(z.string().trim().max(100)),
    type: optionalQuery(transactionType),
    categoryId: optionalQuery(uuid),
    paymentMethod: optionalQuery(paymentMethod),
    startDate: optionalQuery(dateString),
    endDate: optionalQuery(dateString),
    sortBy: optionalQuery(z.enum(['transaction_date', 'amount', 'created_at'])).default('transaction_date'),
    sortOrder: optionalQuery(z.enum(['asc', 'desc'])).default('desc'),
  })
  .refine((d) => !d.startDate || !d.endDate || d.endDate >= d.startDate, {
    message: 'endDate must be on or after startDate',
    path: ['endDate'],
  });
