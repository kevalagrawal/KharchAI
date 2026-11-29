import { z } from 'zod';

export const SUPPORTED_CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'SGD', 'AED', 'CHF', 'CNY', 'ZAR'];

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().max(100, 'Name must be 100 characters or fewer').nullable(),
    currency: z.enum(SUPPORTED_CURRENCIES, { message: 'Unsupported currency' }),
  })
  .partial()
  .refine((d) => Object.keys(d).length > 0, { message: 'Provide at least one field to update' });
