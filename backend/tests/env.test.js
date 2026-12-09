import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { parseEnv } from '../src/config/env.js';

const validEnv = {
  NODE_ENV: 'development',
  PORT: '5000',
  FRONTEND_URL: 'http://localhost:5173',
  CORS_ALLOWED_ORIGINS: 'http://localhost:5173,http://127.0.0.1:5173',
  MAX_FILE_SIZE_MB: '5',
  LOG_LEVEL: 'info',
  TRUST_PROXY: 'false',
  MONGODB_URI: 'mongodb://localhost:27017/careerpilot_dev',
  MONGODB_DB_NAME: 'careerpilot_dev',
  JWT_ACCESS_SECRET: 'a_very_secure_development_access_secret_32_chars',
  JWT_REFRESH_SECRET: 'b_very_secure_development_refresh_secret_32_chars',
  JWT_ACCESS_EXPIRY: '15m',
  JWT_REFRESH_EXPIRY: '7d',
  COOKIE_SECURE: 'false',
  COOKIE_SAME_SITE: 'lax',
  BCRYPT_SALT_ROUNDS: '12',
  PYTHON_SERVICE_URL: 'http://localhost:8000',
  PYTHON_SERVICE_TOKEN: 'c_very_secure_development_internal_token_32_chars',
  PYTHON_REQUEST_TIMEOUT_MS: '45000',
  AI_DAILY_USER_QUOTA: '25',
  STORAGE_PROVIDER: 'minio',
  STORAGE_BUCKET: 'careerpilot-resumes-dev',
  EMAIL_PROVIDER: 'smtp',
  EMAIL_FROM: 'no-reply@careerpilot.local',
};

describe('Backend fail-fast environment config (TASK-003)', () => {
  it('parses a complete valid environment and normalizes CORS origins', () => {
    const config = parseEnv(validEnv);
    expect(config.PORT).toBe(5000);
    expect(config.TRUST_PROXY).toBe(false);
    expect(config.CORS_ALLOWED_ORIGINS_LIST).toEqual([
      'http://localhost:5173',
      'http://127.0.0.1:5173',
    ]);
  });

  it('fails fast with descriptive message when MONGODB_URI or secrets are missing', () => {
    const broken = { ...validEnv };
    delete broken.MONGODB_URI;
    delete broken.JWT_ACCESS_SECRET;

    expect(() => parseEnv(broken)).toThrowError(/MONGODB_URI/);
    expect(() => parseEnv(broken)).toThrowError(/JWT_ACCESS_SECRET/);
  });

  it('rejects wildcard CORS and short secrets', () => {
    let caughtError = null;
    try {
      parseEnv({
        ...validEnv,
        CORS_ALLOWED_ORIGINS: '*',
        PYTHON_SERVICE_TOKEN: 'too_short',
      });
    } catch (err) {
      caughtError = err;
    }

    expect(caughtError).toBeInstanceOf(Error);
    expect(caughtError.message).toMatch(/CORS_ALLOWED_ORIGINS/);
    expect(caughtError.message).toMatch(/PYTHON_SERVICE_TOKEN/);
  });

  it('rejects COOKIE_SAME_SITE=none when COOKIE_SECURE is false', () => {
    expect(() =>
      parseEnv({
        ...validEnv,
        COOKIE_SAME_SITE: 'none',
        COOKIE_SECURE: 'false',
      })
    ).toThrowError(/COOKIE_SECURE/);
  });

  it('rejects placeholder secrets and insecure cookies in production', () => {
    expect(() =>
      parseEnv({
        ...validEnv,
        NODE_ENV: 'production',
        COOKIE_SECURE: 'false',
        JWT_ACCESS_SECRET: 'replace_with_min_32_char_random_access_secret',
      })
    ).toThrowError(/placeholder values in production/);
  });

  it('crashes a Node subprocess immediately on missing required env vars', () => {
    const child = spawnSync(
      process.execPath,
      ['-e', "import('./src/config/env.js').then((m) => m.loadEnv({ loadDotenv: false }))"],
      {
        cwd: process.cwd(),
        env: { PATH: process.env.PATH, NODE_ENV: 'test' },
        encoding: 'utf8',
      }
    );

    expect(child.status).not.toBe(0);
    expect(child.stderr).toContain('Invalid backend environment configuration');
  });
});
