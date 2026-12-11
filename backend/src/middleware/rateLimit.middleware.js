import rateLimit from 'express-rate-limit';

function createRateLimitHandler(code, message) {
  return (req, res) => {
    res.status(429).json({
      success: false,
      error: {
        code,
        message,
      },
      meta: {
        requestId: req.id,
        timestamp: new Date().toISOString(),
      },
    });
  };
}

/**
 * Builds an Express rate limiter returning NextOfSkill's standard 429 envelope.
 */
export function createLimiter({
  windowMs,
  max,
  code = 'RATE_LIMIT_EXCEEDED',
  message = 'Too many requests, please try again later',
  skip,
} = {}) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    ...(skip ? { skip } : {}),
    handler: createRateLimitHandler(code, message),
  });
}

export function createAuthLimiters(config, { skip } = {}) {
  const windowMs = config.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000;
  return {
    strictAuth: createLimiter({
      windowMs,
      max: config.RATE_LIMIT_AUTH_MAX || 10,
      message: 'Too many authentication attempts. Please try again later.',
      skip,
    }),
    sensitiveAuth: createLimiter({
      windowMs,
      max: 5,
      message: 'Too many verification or password reset attempts. Please try again later.',
      skip,
    }),
    refreshAuth: createLimiter({
      windowMs,
      max: 20,
      message: 'Too many token refresh attempts. Please sign in again.',
      skip,
    }),
    standardApi: createLimiter({
      windowMs: 60 * 1000,
      max: config.RATE_LIMIT_API_MAX || 120,
      skip,
    }),
    aiHeavy: createLimiter({
      windowMs: 60 * 60 * 1000,
      max: config.RATE_LIMIT_AI_MAX || 15,
      code: 'AI_QUOTA_EXCEEDED',
      message: 'Hourly AI analysis limit exceeded. Please try again later.',
      skip,
    }),
  };
}
