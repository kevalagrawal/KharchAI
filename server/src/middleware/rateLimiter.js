import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { config } from '../config/env.js';

const handler = (_req, res, _next, options) => {
  res.status(options.statusCode).json({
    success: false,
    message: options.message,
    error: 'rate_limited',
  });
};

/** Applies to every /api request, keyed by IP. */
export const apiLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  limit: config.rateLimit.max,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: 'Too many requests. Please slow down and try again shortly.',
  handler,
});

/** Stricter limit for AI endpoints, keyed by the authenticated user. */
export const aiLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  limit: config.rateLimit.aiMax,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => (req.user?.id ? `user:${req.user.id}` : ipKeyGenerator(req.ip)),
  message: 'AI request limit reached. Please wait a few minutes before trying again.',
  handler,
});
