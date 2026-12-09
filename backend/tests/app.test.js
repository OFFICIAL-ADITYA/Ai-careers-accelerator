import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { validate } from '../src/middleware/validate.middleware.js';
import { sendSuccess } from '../src/utils/response.js';
import { sanitizeNoSqlInput } from '../src/utils/sanitizer.js';

const testConfig = parseEnv({
  NODE_ENV: 'production',
  PORT: '5000',
  FRONTEND_URL: 'https://app.careerpilot.example',
  CORS_ALLOWED_ORIGINS: 'https://app.careerpilot.example',
  MONGODB_URI: 'mongodb://localhost:27017/careerpilot_test',
  JWT_ACCESS_SECRET: 'prod_access_secret_key_minimum_32_characters_long',
  JWT_REFRESH_SECRET: 'prod_refresh_secret_key_minimum_32_characters_long',
  COOKIE_SECURE: 'true',
  COOKIE_SAME_SITE: 'lax',
  PYTHON_SERVICE_URL: 'http://python:8000',
  PYTHON_SERVICE_TOKEN: 'prod_internal_service_token_minimum_32_chars_long',
  STORAGE_BUCKET: 'careerpilot-resumes-test',
  EMAIL_FROM: 'no-reply@careerpilot.example',
});

describe('Express Core, Security Headers, CORS & Error Handling (TASK-010 & TASK-011)', () => {
  const app = createApp(testConfig, {
    checkDbHealth: () => 'connected',
    pythonClient: {
      checkHealth: async () => ({ status: 'reachable', modelsLoaded: { spacy: true } }),
    },
    mountRoutes: (expressApp) => {
      expressApp.post(
        '/api/v1/test-validate',
        validate({
          body: z.object({
            email: z.string().email(),
          }),
        }),
        (req, res) => sendSuccess(res, { data: req.body })
      );
      expressApp.get('/api/v1/test-crash', () => {
        throw new Error('Sensitive internal DB failure detail');
      });
    },
  });

  it('sets Helmet security headers, X-Request-Id, and healthy envelope on /api/v1/health', async () => {
    const res = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'https://app.careerpilot.example')
      .set('X-Request-Id', 'req_trace_12345');

    expect(res.status).toBe(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-request-id']).toBe('req_trace_12345');
    expect(res.headers['access-control-allow-origin']).toBe('https://app.careerpilot.example');
    expect(res.body.success).toBe(true);
    expect(res.body.data).toEqual({
      status: 'ok',
      mongodb: 'connected',
      pythonAi: 'reachable',
    });
    expect(res.body.meta.requestId).toBe('req_trace_12345');
  });

  it('rejects unknown CORS origin cleanly', async () => {
    const res = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'https://evil.attacker.example');

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('CORS_NOT_ALLOWED');
  });

  it('returns standardized 400 VALIDATION_ERROR from Zod validate middleware', async () => {
    const res = await request(app).post('/api/v1/test-validate').send({ email: 'not-an-email' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details[0].field).toBe('body.email');
  });

  it('never leaks internal error messages or stack traces on 500 in production', async () => {
    const res = await request(app).get('/api/v1/test-crash');

    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_SERVER_ERROR');
    expect(JSON.stringify(res.body)).not.toContain('Sensitive internal DB failure detail');
    expect(res.body.stack).toBeUndefined();
  });

  it('strips NoSQL operator keys recursively', () => {
    const sanitized = sanitizeNoSqlInput({
      email: 'user@example.com',
      $where: 'sleep(1000)',
      nested: { 'user.role': 'admin', $gt: '', safe: 123 },
    });

    expect(sanitized).toEqual({
      email: 'user@example.com',
      nested: { safe: 123 },
    });
  });
});
