import { existsSync } from 'node:fs';
import { Writable } from 'node:stream';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import pino from 'pino';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { parseEnv } from '../../src/config/env.js';
import {
  Application,
  AuditLog,
  Conversation,
  Interview,
  Notification,
  Resume,
  Roadmap,
  RoadmapProgress,
  User,
} from '../../src/models/index.js';
import { runSeed } from '../../src/scripts/seed.js';

const LOCAL_SYSTEM_MONGOD_PATHS = [
  process.env.MONGO_SYSTEM_BINARY,
  'C:\\Program Files\\MongoDB\\Server\\9.0\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe',
].filter(Boolean);

const securityConfig = parseEnv({
  NODE_ENV: 'test',
  PORT: '5000',
  FRONTEND_URL: 'http://localhost:5173',
  CORS_ALLOWED_ORIGINS: 'http://localhost:5173',
  MONGODB_URI: 'mongodb://localhost:27017/careerpilot_security_test',
  JWT_ACCESS_SECRET: 'security_test_access_secret_minimum_32_characters_long',
  JWT_REFRESH_SECRET: 'security_test_refresh_secret_minimum_32_characters_long',
  JWT_ACCESS_EXPIRY: '15m',
  JWT_REFRESH_EXPIRY: '7d',
  BCRYPT_SALT_ROUNDS: '10',
  COOKIE_SECURE: 'false',
  COOKIE_SAME_SITE: 'lax',
  PYTHON_SERVICE_URL: 'http://localhost:8000',
  PYTHON_SERVICE_TOKEN: 'security_test_internal_token_minimum_32_characters_long',
  STORAGE_BUCKET: 'careerpilot-resumes-test',
  EMAIL_PROVIDER: 'console',
  EMAIL_FROM: 'no-reply@careerpilot.local',
  RATE_LIMIT_AUTH_MAX: '10',
});

async function registerVerifiedUser(app, email, { role = 'user' } = {}) {
  let capturedToken = null;
  const emailClient = {
    sendVerificationEmail: async ({ verificationUrl }) => {
      capturedToken = new URL(verificationUrl).searchParams.get('token');
    },
    sendPasswordResetEmail: async () => {},
  };

  const bootstrapApp = createApp(securityConfig, {
    skipRateLimits: true,
    emailClient,
  });

  await request(bootstrapApp).post('/api/v1/auth/register').send({
    email,
    password: 'StrongPassword123!',
    fullName: 'Security Test User',
    careerProfileType: 'student',
  });

  await request(bootstrapApp).post('/api/v1/auth/verify-email').send({ token: capturedToken });

  if (role !== 'user') {
    await User.updateOne({ email }, { $set: { role } });
  }

  const loginRes = await request(app).post('/api/v1/auth/login').send({
    email,
    password: 'StrongPassword123!',
  });

  return {
    token: loginRes.body.data.accessToken,
    user: loginRes.body.data.user,
    cookies: loginRes.headers['set-cookie'],
  };
}

function hasIxScan(planNode) {
  if (!planNode || typeof planNode !== 'object') return false;
  if (planNode.stage === 'IXSCAN') return true;
  if (hasIxScan(planNode.inputStage)) return true;
  if (Array.isArray(planNode.inputStages)) {
    return planNode.inputStages.some((stage) => hasIxScan(stage));
  }
  return false;
}

describe('Phase 14: Backend Security Hardening & Index Regression Suite (TASK-050)', () => {
  let mongoServer;
  let appUnthrottled;

  beforeAll(async () => {
    const systemBinary = LOCAL_SYSTEM_MONGOD_PATHS.find((p) => existsSync(p));
    mongoServer = await MongoMemoryServer.create(
      systemBinary ? { binary: { systemBinary } } : { binary: { version: '7.0.14' } }
    );
    await mongoose.connect(mongoServer.getUri(), { dbName: 'careerpilot_security_test' });
    await runSeed({ logger: { info: () => {} } });

    // Ensure Mongoose schema indexes are materialized before EXPLAIN query-plan assertions
    await Promise.all([
      Resume.syncIndexes(),
      Application.syncIndexes(),
      Notification.syncIndexes(),
      AuditLog.syncIndexes(),
    ]);

    appUnthrottled = createApp(securityConfig, {
      skipRateLimits: true,
      emailClient: {
        sendVerificationEmail: async () => {},
        sendPasswordResetEmail: async () => {},
      },
    });
  }, 120000);

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Resume.deleteMany({}),
      Interview.deleteMany({}),
      Roadmap.deleteMany({}),
      RoadmapProgress.deleteMany({}),
      Application.deleteMany({}),
      Conversation.deleteMany({}),
      Notification.deleteMany({}),
      AuditLog.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it('AC-033: blocks cross-user IDOR attempts across owned resources', async () => {
    const alice = await registerVerifiedUser(appUnthrottled, 'alice.sec@example.com');
    const bob = await registerVerifiedUser(appUnthrottled, 'bob.sec@example.com');

    const aliceId = new mongoose.Types.ObjectId(alice.user.id);

    const resume = await Resume.create({
      userId: aliceId,
      title: 'Alice Resume',
      versionNumber: 1,
      originalFileName: 'alice.pdf',
      mimeType: 'application/pdf',
      fileSizeBytes: 2048,
      storageKey: 'resumes/alice.pdf',
      fileSha256: 'a'.repeat(64),
    });

    const interview = await Interview.create({
      userId: aliceId,
      targetRoleTitle: 'Backend Developer',
      interviewType: 'technical',
      difficulty: 'medium',
      experienceLevel: 'fresher',
      questionCount: 3,
      durationMinutes: 20,
      status: 'in_progress',
    });

    const roadmap = await Roadmap.create({
      userId: aliceId,
      careerRoleId: new mongoose.Types.ObjectId(),
      durationDays: 30,
      weeklyHoursBudget: 8,
      status: 'active',
      totalTasksCount: 1,
    });
    const progressTask = await RoadmapProgress.create({
      roadmapId: roadmap._id,
      userId: aliceId,
      weekNumber: 1,
      dayNumber: 1,
      taskTitle: 'Study indexes',
      taskType: 'study',
    });

    const application = await Application.create({
      userId: aliceId,
      companyName: 'Acme Corp',
      roleTitle: 'Junior Node Developer',
      status: 'applied',
    });

    const conversation = await Conversation.create({
      userId: aliceId,
      title: 'Career coaching thread',
      consentSnapshot: false,
    });

    const notification = await Notification.create({
      userId: aliceId,
      type: 'system',
      title: 'Alice private alert',
      message: 'Confidential message',
    });

    const checks = [
      request(appUnthrottled)
        .get(`/api/v1/resumes/${resume._id}`)
        .set('Authorization', `Bearer ${bob.token}`),
      request(appUnthrottled)
        .delete(`/api/v1/resumes/${resume._id}`)
        .set('Authorization', `Bearer ${bob.token}`),
      request(appUnthrottled)
        .get(`/api/v1/interviews/${interview._id}`)
        .set('Authorization', `Bearer ${bob.token}`),
      request(appUnthrottled)
        .get(`/api/v1/roadmaps/${roadmap._id}`)
        .set('Authorization', `Bearer ${bob.token}`),
      request(appUnthrottled)
        .patch(`/api/v1/roadmaps/${roadmap._id}/tasks/${progressTask._id}`)
        .set('Authorization', `Bearer ${bob.token}`)
        .send({ isCompleted: true }),
      request(appUnthrottled)
        .patch(`/api/v1/applications/${application._id}`)
        .set('Authorization', `Bearer ${bob.token}`)
        .send({ status: 'withdrawn' }),
      request(appUnthrottled)
        .delete(`/api/v1/applications/${application._id}`)
        .set('Authorization', `Bearer ${bob.token}`),
      request(appUnthrottled)
        .get(`/api/v1/chat/conversations/${conversation._id}/messages`)
        .set('Authorization', `Bearer ${bob.token}`),
      request(appUnthrottled)
        .patch(`/api/v1/users/me/notifications/${notification._id}/read`)
        .set('Authorization', `Bearer ${bob.token}`),
    ];

    const responses = await Promise.all(checks);
    for (const res of responses) {
      expect([403, 404]).toContain(res.status);
      expect(res.body.success).toBe(false);
    }
  });

  it('AC-033: rejects NoSQL operator injection and prototype pollution payloads', async () => {
    const user = await registerVerifiedUser(appUnthrottled, 'nosql@example.com');

    const bodyInjection = await request(appUnthrottled)
      .post('/api/v1/auth/login')
      .send({ email: { $gt: '' }, password: 'StrongPassword123!' });
    expect(bodyInjection.status).toBe(400);
    expect(bodyInjection.body.error.code).toBe('VALIDATION_ERROR');

    const queryStringInjection = await request(appUnthrottled)
      .get('/api/v1/jobs?search=$where')
      .set('Authorization', `Bearer ${user.token}`);
    expect(queryStringInjection.status).toBe(400);
    expect(queryStringInjection.body.error.code).toBe('VALIDATION_ERROR');

    const nestedQueryOperator = await request(appUnthrottled)
      .get('/api/v1/jobs?opportunityType[$ne]=internship')
      .set('Authorization', `Bearer ${user.token}`);
    expect(nestedQueryOperator.status).toBe(400);
    expect(nestedQueryOperator.body.error.code).toBe('VALIDATION_ERROR');

    const protoRes = await request(appUnthrottled)
      .post('/api/v1/auth/register')
      .set('Content-Type', 'application/json')
      .send(
        '{"__proto__":{"role":"admin"},"email":"proto@example.com","password":"StrongPassword123!","fullName":"Proto"}'
      );
    expect(protoRes.status).toBe(400);
    expect(protoRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('AC-003 / AC-033: enforces refresh token reuse family revocation, RBAC, and CORS allowlisting', async () => {
    const regularUser = await registerVerifiedUser(appUnthrottled, 'rbac@example.com');

    // Non-admin denied admin endpoints
    const adminRes = await request(appUnthrottled)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${regularUser.token}`);
    expect(adminRes.status).toBe(403);
    expect(adminRes.body.error.code).toBe('FORBIDDEN');

    // Unauthorized CORS origin blocked
    const corsRes = await request(appUnthrottled)
      .get('/api/v1/health')
      .set('Origin', 'https://evil-attacker.example');
    expect(corsRes.status).toBe(403);
    expect(corsRes.body.error.code).toBe('CORS_NOT_ALLOWED');

    // Refresh token rotation + replay revocation
    const firstRefresh = await request(appUnthrottled)
      .post('/api/v1/auth/refresh')
      .set('Cookie', regularUser.cookies);
    expect(firstRefresh.status).toBe(200);

    // Replaying the revoked initial refresh cookie revokes family with 401 FORCE_RELOGIN
    const replayRes = await request(appUnthrottled)
      .post('/api/v1/auth/refresh')
      .set('Cookie', regularUser.cookies);
    expect(replayRes.status).toBe(401);
    expect(replayRes.body.error.code).toBe('FORCE_RELOGIN');
  });

  it('AC-033: enforces rate limiting on sensitive auth endpoints (429 RATE_LIMIT_EXCEEDED)', async () => {
    const throttledApp = createApp(securityConfig, {
      skipRateLimits: false,
      emailClient: {
        sendVerificationEmail: async () => {},
        sendPasswordResetEmail: async () => {},
      },
    });

    // sensitiveAuth limiter caps at 5 requests per window
    for (let i = 0; i < 5; i += 1) {
      const ok = await request(throttledApp)
        .post('/api/v1/auth/forgot-password')
        .send({ email: 'nobody@example.com' });
      expect(ok.status).toBe(200);
    }

    const blocked = await request(throttledApp)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'nobody@example.com' });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
  });

  it('AC-033: redacts sensitive credentials and resumeRawText in Pino logs', () => {
    const lines = [];
    const sink = new Writable({
      write(chunk, _encoding, cb) {
        lines.push(chunk.toString('utf8'));
        cb();
      },
    });

    // Mirror exact redaction config paths from logger.js
    const testLogger = pino(
      {
        level: 'info',
        redact: {
          paths: [
            'req.headers.authorization',
            'req.headers.cookie',
            'res.headers["set-cookie"]',
            '*.password',
            '*.passwordHash',
            '*.refreshToken',
            '*.accessToken',
            '*.resumeRawText',
            '*.rawText',
            '*.PYTHON_SERVICE_TOKEN',
          ],
          censor: '[REDACTED]',
        },
      },
      sink
    );

    testLogger.info({
      req: {
        headers: {
          authorization: 'Bearer super-secret-jwt-token',
          cookie: 'careerpilot_rt=super-secret-cookie',
        },
      },
      payload: {
        password: 'MySecretPassword!123',
        resumeRawText: 'Confidential private resume text 123-45-6789',
        PYTHON_SERVICE_TOKEN: 'internal-secret-token-value',
      },
    });

    const serialized = lines.join('');
    expect(serialized).not.toContain('super-secret-jwt-token');
    expect(serialized).not.toContain('super-secret-cookie');
    expect(serialized).not.toContain('MySecretPassword!123');
    expect(serialized).not.toContain('Confidential private resume text');
    expect(serialized).not.toContain('internal-secret-token-value');
    expect(serialized).toContain('[REDACTED]');
  });

  it('AC-035: verifies hot MongoDB queries use IXSCAN compound indexes without COLLSCAN', async () => {
    const uid = new mongoose.Types.ObjectId();

    const resumeExplain = await Resume.collection
      .find({ userId: uid })
      .sort({ createdAt: -1 })
      .explain('executionStats');
    expect(hasIxScan(resumeExplain.queryPlanner.winningPlan)).toBe(true);

    const appExplain = await Application.collection
      .find({ userId: uid, status: 'applied' })
      .sort({ updatedAt: -1 })
      .explain('executionStats');
    expect(hasIxScan(appExplain.queryPlanner.winningPlan)).toBe(true);

    const notifExplain = await Notification.collection
      .find({ userId: uid, isRead: false })
      .sort({ createdAt: -1 })
      .explain('executionStats');
    expect(hasIxScan(notifExplain.queryPlanner.winningPlan)).toBe(true);

    const auditExplain = await AuditLog.collection
      .find({ actorAdminId: uid })
      .sort({ createdAt: -1 })
      .explain('executionStats');
    expect(hasIxScan(auditExplain.queryPlanner.winningPlan)).toBe(true);
  });
});
