import { z } from 'zod';
import { dateString, transactionType } from './common.js';

// Optional focus period + the client's local date (for "this month" etc.).
const periodFields = {
  startDate: dateString.optional(),
  endDate: dateString.optional(),
  today: dateString.optional(),
};

const periodRefinements = (schema) =>
  schema
    .refine((d) => Boolean(d.startDate) === Boolean(d.endDate), {
      message: 'Provide both startDate and endDate, or neither',
      path: ['endDate'],
    })
    .refine((d) => !d.startDate || !d.endDate || d.endDate >= d.startDate, {
      message: 'endDate must be on or after startDate',
      path: ['endDate'],
    });

export const insightRequestSchema = periodRefinements(z.object(periodFields));

export const chatRequestSchema = periodRefinements(
  z.object({
    ...periodFields,
    message: z.string().trim().min(1, 'Please type a question').max(1000, 'Question must be 1000 characters or fewer'),
    history: z
      .array(
        z.object({
          role: z.enum(['user', 'assistant']),
          content: z.string().max(4000),
        }),
      )
      .max(10)
      .default([]),
  }),
);

export const transactionTipRequestSchema = z.object({
  transactionId: z.guid({ message: 'Invalid transaction id' }),
});

export const categorizeRequestSchema = z.object({
  description: z.string().trim().min(2, 'Description is too short').max(255),
  type: transactionType.default('expense'),
});
