import multer from 'multer';
import { AppError, Errors } from '../utils/AppError.js';

export function notFoundHandler(req, _res, next) {
  next(Errors.notFound(`Route ${req.method} ${req.originalUrl} not found`));
}

/**
 * Centralized Express error serializer conforming to `API_DOCUMENTATION.md` §1.1.
 * Never leaks stack traces or raw internal payloads to clients.
 */
export function errorHandler(err, req, res, _next) {
  let appError = err;

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      appError = Errors.payloadTooLarge();
    } else {
      appError = Errors.validation(err.message);
    }
  } else if (err?.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    appError = Errors.validation('Malformed JSON request body');
  } else if (err?.name === 'ValidationError' && err?.errors) {
    const details = Object.entries(err.errors).map(([field, val]) => ({
      field,
      message: val.message,
    }));
    appError = Errors.validation('Database validation failed', details);
  } else if (err?.code === 11000) {
    appError = Errors.conflict('Duplicate value violates unique constraint');
  } else if (!(err instanceof AppError)) {
    appError = new AppError(500, 'INTERNAL_SERVER_ERROR', 'An unexpected error occurred');
  }

  const log = req.log;
  if (log) {
    if (appError.statusCode >= 500) {
      log.error({ err, requestId: req.id }, appError.message);
    } else {
      log.warn({ code: appError.code, statusCode: appError.statusCode, requestId: req.id });
    }
  }

  return res.status(appError.statusCode).json({
    success: false,
    error: {
      code: appError.code,
      message: appError.message,
      ...(appError.details ? { details: appError.details } : {}),
    },
    meta: {
      requestId: req.id,
      timestamp: new Date().toISOString(),
    },
  });
}
