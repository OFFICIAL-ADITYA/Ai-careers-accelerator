export class AppError extends Error {
  /**
   * @param {number} statusCode
   * @param {string} code
   * @param {string} message
   * @param {Array<{ field?: string, message: string }>} [details]
   */
  constructor(statusCode, code, message, details = undefined) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace?.(this, AppError);
  }
}

export const Errors = {
  validation: (message = 'Invalid input parameters', details = []) =>
    new AppError(400, 'VALIDATION_ERROR', message, details),
  invalidFileType: (message = 'Unsupported or invalid file content') =>
    new AppError(400, 'INVALID_FILE_TYPE', message),
  unauthorized: (message = 'Authentication required', code = 'UNAUTHORIZED') =>
    new AppError(401, code, message),
  forbidden: (message = 'Access denied', code = 'FORBIDDEN') => new AppError(403, code, message),
  notFound: (message = 'Requested resource was not found') =>
    new AppError(404, 'RESOURCE_NOT_FOUND', message),
  conflict: (message = 'Resource conflict', code = 'CONFLICT') => new AppError(409, code, message),
  payloadTooLarge: (message = 'Uploaded file exceeds maximum allowed size') =>
    new AppError(413, 'PAYLOAD_TOO_LARGE', message),
  rateLimit: (
    message = 'Too many requests, please try again later',
    code = 'RATE_LIMIT_EXCEEDED'
  ) => new AppError(429, code, message),
  aiUnavailable: (message = 'AI service is temporarily unavailable') =>
    new AppError(503, 'AI_PROVIDER_UNAVAILABLE', message),
};
