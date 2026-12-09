import pino from 'pino';
import pinoHttp from 'pino-http';

const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  '*.password',
  '*.passwordHash',
  '*.refreshToken',
  '*.accessToken',
  '*.resumeRawText',
  '*.rawText',
  '*.GEMINI_API_KEY',
  '*.OPENAI_API_KEY',
  '*.PYTHON_SERVICE_TOKEN',
];

/**
 * Creates a structured Pino logger with PII & credential redaction.
 * @param {{ level?: string, env?: string }} [options]
 */
export function createLogger({ level = 'info', env = 'development' } = {}) {
  return pino({
    level: env === 'test' && !process.env.DEBUG_LOGS ? 'silent' : level,
    redact: {
      paths: REDACT_PATHS,
      censor: '[REDACTED]',
    },
    base: {
      service: 'careerpilot-backend',
    },
    timestamp: pino.stdTimeFunctions.isoTime,
  });
}

/**
 * Creates HTTP request logging middleware correlated with `req.id`.
 * @param {import('pino').Logger} logger
 */
export function createHttpLogger(logger) {
  return pinoHttp({
    logger,
    genReqId: (req) => req.id,
    customProps: (req) => ({
      requestId: req.id,
    }),
  });
}
