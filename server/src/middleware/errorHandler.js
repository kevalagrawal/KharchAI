import { config } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export function notFound(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.path}`));
}

// Express identifies error handlers by their 4-argument signature.
export function errorHandler(err, req, res, _next) {
  // Body parser errors
  if (err?.type === 'entity.too.large') {
    err = new ApiError(413, 'Request body is too large');
  } else if (err?.type === 'entity.parse.failed') {
    err = ApiError.badRequest('Request body is not valid JSON');
  }

  const isApiError = err instanceof ApiError;
  const status = isApiError ? err.status : 500;

  if (!isApiError || status >= 500) {
    // Log method/path and error only — never request bodies (financial data).
    console.error(`[error] ${req.method} ${req.path} -> ${status}:`, isApiError ? err.error || err.message : err);
  }

  const body = {
    success: false,
    message: isApiError ? err.message : 'Something went wrong. Please try again.',
    error: isApiError ? err.error || err.message : config.isProduction ? 'internal_error' : String(err?.message || err),
  };
  if (isApiError && err.details) body.details = err.details;

  res.status(status).json(body);
}
