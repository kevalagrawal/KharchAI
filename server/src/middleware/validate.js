import { ApiError } from '../utils/ApiError.js';

/**
 * Validates req.body / req.query / req.params against Zod schemas.
 * Parsed (coerced, stripped) values are placed on req.validated.
 */
export function validate({ body, query, params } = {}) {
  return (req, _res, next) => {
    const validated = {};
    const issues = [];
    for (const [source, schema] of Object.entries({ body, query, params })) {
      if (!schema) continue;
      const result = schema.safeParse(req[source] ?? {});
      if (result.success) {
        validated[source] = result.data;
      } else {
        for (const issue of result.error.issues) {
          issues.push({ field: [source, ...issue.path].join('.'), message: issue.message });
        }
      }
    }
    if (issues.length) {
      return next(ApiError.badRequest(issues[0].message, { error: 'validation_failed', details: issues }));
    }
    req.validated = validated;
    return next();
  };
}
