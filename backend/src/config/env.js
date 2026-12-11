import dotenv from 'dotenv';
import { z } from 'zod';

const PLACEHOLDER_MARKERS = ['replace_with_', 'changeme', 'dev_only_'];

const booleanFromEnv = z.preprocess((val) => {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const normalized = val.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') return true;
    if (normalized === 'false' || normalized === '0') return false;
  }
  return val;
}, z.boolean());

const secretSchema = (label) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(32, `${label} must be at least 32 characters long`);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    FRONTEND_URL: z.string().url('FRONTEND_URL must be a valid URL'),
    CORS_ALLOWED_ORIGINS: z
      .string({ error: 'CORS_ALLOWED_ORIGINS is required' })
      .trim()
      .min(1, 'CORS_ALLOWED_ORIGINS must contain at least one origin'),
    MAX_FILE_SIZE_MB: z.coerce.number().int().min(1).max(25).default(5),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    TRUST_PROXY: booleanFromEnv.default(false),

    MONGODB_URI: z
      .string({ error: 'MONGODB_URI is required' })
      .trim()
      .refine(
        (val) => val.startsWith('mongodb://') || val.startsWith('mongodb+srv://'),
        'MONGODB_URI must start with mongodb:// or mongodb+srv://'
      ),
    MONGODB_DB_NAME: z.string().trim().min(1).default('careerpilot_dev'),

    JWT_ACCESS_SECRET: secretSchema('JWT_ACCESS_SECRET'),
    JWT_REFRESH_SECRET: secretSchema('JWT_REFRESH_SECRET'),
    JWT_ACCESS_EXPIRY: z.string().trim().min(2).default('15m'),
    JWT_REFRESH_EXPIRY: z.string().trim().min(2).default('7d'),
    COOKIE_SECURE: booleanFromEnv.default(false),
    COOKIE_SAME_SITE: z.enum(['strict', 'lax', 'none']).default('lax'),
    BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),

    PYTHON_SERVICE_URL: z.string().url('PYTHON_SERVICE_URL must be a valid URL'),
    PYTHON_SERVICE_TOKEN: secretSchema('PYTHON_SERVICE_TOKEN'),
    PYTHON_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(45000),
    AI_DAILY_USER_QUOTA: z.coerce.number().int().min(1).max(1000).default(25),

    STORAGE_PROVIDER: z.enum(['minio', 's3', 'r2']).default('minio'),
    STORAGE_BUCKET: z.string().trim().min(1, 'STORAGE_BUCKET is required'),
    STORAGE_REGION: z.string().trim().min(1).default('us-east-1'),
    STORAGE_ENDPOINT: z.string().trim().optional().default(''),
    STORAGE_ACCESS_KEY: z.string().trim().optional().default(''),
    STORAGE_SECRET_KEY: z.string().trim().optional().default(''),
    STORAGE_SIGNED_URL_TTL_SECONDS: z.coerce.number().int().min(30).max(3600).default(300),

    JOB_API_PROVIDER: z.enum(['demo', 'adzuna', 'jsearch', 'custom_feed']).default('demo'),
    JOB_API_APP_ID: z.string().trim().optional().default(''),
    JOB_API_KEY: z.string().trim().optional().default(''),
    JOB_API_BASE_URL: z.string().trim().optional().default(''),
    JOB_API_TIMEOUT_MS: z.coerce.number().int().min(2000).max(30000).default(10000),

    EMAIL_PROVIDER: z.enum(['console', 'smtp', 'resend']).default('smtp'),
    EMAIL_FROM: z.string().email('EMAIL_FROM must be a valid email address'),
    SMTP_HOST: z.string().trim().optional().default('localhost'),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(1025),
    SMTP_USER: z.string().trim().optional().default(''),
    SMTP_PASS: z.string().trim().optional().default(''),
    RESEND_API_KEY: z.string().trim().optional().default(''),

    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(900000),
    RATE_LIMIT_AUTH_MAX: z.coerce.number().int().min(1).default(10),
    RATE_LIMIT_API_MAX: z.coerce.number().int().min(1).default(120),
    RATE_LIMIT_AI_MAX: z.coerce.number().int().min(1).default(15),
    SENTRY_DSN: z.string().trim().optional().default(''),
  })
  .superRefine((data, ctx) => {
    const origins = data.CORS_ALLOWED_ORIGINS.split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    if (origins.length === 0 || origins.includes('*')) {
      ctx.addIssue({
        code: 'custom',
        path: ['CORS_ALLOWED_ORIGINS'],
        message: 'CORS_ALLOWED_ORIGINS must specify explicit origins and never "*"',
      });
    }

    for (const origin of origins) {
      if (origin !== '*' && !z.string().url().safeParse(origin).success) {
        ctx.addIssue({
          code: 'custom',
          path: ['CORS_ALLOWED_ORIGINS'],
          message: `Invalid CORS origin URL: ${origin}`,
        });
      }
    }

    if (data.COOKIE_SAME_SITE === 'none' && !data.COOKIE_SECURE) {
      ctx.addIssue({
        code: 'custom',
        path: ['COOKIE_SECURE'],
        message: 'COOKIE_SECURE must be true when COOKIE_SAME_SITE is "none"',
      });
    }

    if (data.JWT_ACCESS_SECRET === data.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_REFRESH_SECRET'],
        message: 'JWT_REFRESH_SECRET must be distinct from JWT_ACCESS_SECRET',
      });
    }

    if (data.NODE_ENV === 'production' || data.NODE_ENV === 'staging') {
      const secretsToCheck = [
        ['JWT_ACCESS_SECRET', data.JWT_ACCESS_SECRET],
        ['JWT_REFRESH_SECRET', data.JWT_REFRESH_SECRET],
        ['PYTHON_SERVICE_TOKEN', data.PYTHON_SERVICE_TOKEN],
      ];

      for (const [key, value] of secretsToCheck) {
        const lower = value.toLowerCase();
        if (PLACEHOLDER_MARKERS.some((marker) => lower.includes(marker))) {
          ctx.addIssue({
            code: 'custom',
            path: [key],
            message: `${key} cannot use placeholder values in ${data.NODE_ENV}`,
          });
        }
      }

      if (!data.COOKIE_SECURE) {
        ctx.addIssue({
          code: 'custom',
          path: ['COOKIE_SECURE'],
          message: `COOKIE_SECURE must be true in ${data.NODE_ENV}`,
        });
      }
    }
  });

/**
 * Parses and validates backend environment variables without exiting the process.
 * @param {Record<string, string | undefined>} rawEnv
 */
export function parseEnv(rawEnv = process.env) {
  const result = envSchema.safeParse(rawEnv);

  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `- ${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid backend environment configuration:\n${formatted}`);
  }

  return Object.freeze({
    ...result.data,
    CORS_ALLOWED_ORIGINS_LIST: Object.freeze(
      result.data.CORS_ALLOWED_ORIGINS.split(',')
        .map((origin) => origin.trim())
        .filter(Boolean)
    ),
  });
}

/**
 * Loads `.env` if present and validates required environment variables.
 * Throws a descriptive error immediately if any required setting is missing or invalid.
 */
export function loadEnv({ loadDotenv = true, rawEnv = process.env } = {}) {
  if (loadDotenv) {
    dotenv.config({ quiet: true });
  }
  return parseEnv(rawEnv);
}
