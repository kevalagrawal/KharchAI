export class ApiError extends Error {
  /**
   * @param {number} status HTTP status code
   * @param {string} message User-facing message
   * @param {object} [options]
   * @param {string} [options.error] Developer-safe detail (never secrets)
   * @param {unknown} [options.details] Structured details, e.g. validation issues
   */
  constructor(status, message, { error, details } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.error = error;
    this.details = details;
  }

  static badRequest(message, opts) {
    return new ApiError(400, message, opts);
  }
  static unauthorized(message = 'Authentication required', opts) {
    return new ApiError(401, message, opts);
  }
  static forbidden(message = 'You do not have access to this resource', opts) {
    return new ApiError(403, message, opts);
  }
  static notFound(message = 'Resource not found', opts) {
    return new ApiError(404, message, opts);
  }
  static conflict(message, opts) {
    return new ApiError(409, message, opts);
  }
}
