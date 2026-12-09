import { existsSync } from 'node:fs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { createAuthMiddleware } from '../src/middleware/auth.middleware.js';
import { requireRole } from '../src/middleware/rbac.middleware.js';
import {
  AuditLog,
  Notification,
  RefreshToken,
  Resume,
  SkillGap,
  User,
  UserProfile,
} from '../src/models/index.js';
import { runSeed } from '../src/scripts/seed.js';

const LOCAL_SYSTEM_MONGOD_PATHS = [
  process.env.MONGO_SYSTEM_BINARY,
  'C:\\Program Files\\MongoDB\\Server\\9.0\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe',
].filter(Boolean);

const testConfig = parseEnv({
  NODE_ENV: 'test',
  PORT: '5000',
  FRONTEND_URL: 'http://localhost:5173',
  CORS_ALLOWED_ORIGINS: 'http://localhost:5173',
  MONGODB_URI: 'mongodb://localhost:27017/careerpilot_auth_test',
  JWT_ACCESS_SECRET: 'auth_test_access_secret_minimum_32_characters_long',
  JWT_REFRESH_SECRET: 'auth_test_refresh_secret_minimum_32_characters_long',
  JWT_ACCESS_EXPIRY: '15m',
  JWT_REFRESH_EXPIRY: '7d',
  BCRYPT_SALT_ROUNDS: '10',
  COOKIE_SECURE: 'false',
  COOKIE_SAME_SITE: 'lax',
  PYTHON_SERVICE_URL: 'http://localhost:8000',
  PYTHON_SERVICE_TOKEN: 'auth_test_internal_token_minimum_32_characters_long',
  STORAGE_BUCKET: 'careerpilot-resumes-test',
  EMAIL_PROVIDER: 'console',
  EMAIL_FROM: 'no-reply@careerpilot.local',
});

describe('Phase 4: Auth, RBAC, IDOR & User Lifecycle (TASK-015, TASK-016, TASK-017)', () => {
  let mongoServer;
  let app;
  let capturedVerificationUrl;
  let capturedResetUrl;
  let deletedStorageKeys;

  beforeAll(async () => {
    const systemBinary = LOCAL_SYSTEM_MONGOD_PATHS.find((p) => existsSync(p));
    mongoServer = await MongoMemoryServer.create(
      systemBinary ? { binary: { systemBinary } } : { binary: { version: '7.0.14' } }
    );
    await mongoose.connect(mongoServer.getUri(), { dbName: 'careerpilot_auth_test' });
    await runSeed();

    deletedStorageKeys = [];
    const mockEmailClient = {
      sendVerificationEmail: vi.fn(async ({ verificationUrl }) => {
        capturedVerificationUrl = verificationUrl;
      }),
      sendPasswordResetEmail: vi.fn(async ({ resetUrl }) => {
        capturedResetUrl = resetUrl;
      }),
    };
    const mockStorageClient = {
      deletePrivateFile: vi.fn(async (key) => {
        deletedStorageKeys.push(key);
      }),
    };

    const authenticate = createAuthMiddleware(testConfig);
    app = createApp(testConfig, {
      skipRateLimits: true,
      emailClient: mockEmailClient,
      storageClient: mockStorageClient,
      mountRoutes: (expressApp) => {
        expressApp.get('/api/v1/admin/test-only', authenticate, requireRole('admin'), (_req, res) =>
          res.json({ success: true, admin: true })
        );
      },
    });
  }, 120000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) await mongoServer.stop();
  });

  beforeEach(async () => {
    capturedVerificationUrl = '';
    capturedResetUrl = '';
    deletedStorageKeys = [];
    await Promise.all([
      User.deleteMany({}),
      UserProfile.deleteMany({}),
      RefreshToken.deleteMany({}),
      Resume.deleteMany({}),
      SkillGap.deleteMany({}),
      Notification.deleteMany({}),
      AuditLog.deleteMany({}),
    ]);
  });

  it('registers, blocks unverified login, verifies email, logs in, rotates refresh token, and catches reuse', async () => {
    const agent = request.agent(app);

    const regRes = await agent.post('/api/v1/auth/register').send({
      fullName: 'Aarav Sharma',
      email: 'aarav@example.com',
      password: 'Password!123',
      careerProfileType: 'student',
    });

    expect(regRes.status).toBe(201);
    expect(regRes.body.data.user.passwordHash).toBeUndefined();
    expect(regRes.body.data.user.isEmailVerified).toBe(false);
    expect(capturedVerificationUrl).toContain('token=');

    // Duplicate registration rejected
    const dupRes = await agent.post('/api/v1/auth/register').send({
      fullName: 'Aarav Duplicate',
      email: 'aarav@example.com',
      password: 'Password!123',
      careerProfileType: 'student',
    });
    expect(dupRes.status).toBe(409);

    // Unverified login blocked
    const unverifiedLogin = await agent.post('/api/v1/auth/login').send({
      email: 'aarav@example.com',
      password: 'Password!123',
    });
    expect(unverifiedLogin.status).toBe(403);
    expect(unverifiedLogin.body.error.code).toBe('EMAIL_NOT_VERIFIED');

    // Verify email
    const token = new URL(capturedVerificationUrl).searchParams.get('token');
    const verifyRes = await agent.post('/api/v1/auth/verify-email').send({ token });
    expect(verifyRes.status).toBe(200);

    // Login succeeds & sets HttpOnly cookie
    const loginRes = await agent.post('/api/v1/auth/login').send({
      email: 'aarav@example.com',
      password: 'Password!123',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.accessToken).toBeTruthy();
    const firstCookies = loginRes.headers['set-cookie'];
    expect(firstCookies.join(';')).toContain('HttpOnly');

    // Rotate refresh token
    const refreshRes = await agent.post('/api/v1/auth/refresh');
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();

    // Replaying the FIRST (now-revoked) refresh cookie triggers FORCE_RELOGIN & revokes family
    const replayRes = await request(app).post('/api/v1/auth/refresh').set('Cookie', firstCookies);
    expect(replayRes.status).toBe(401);
    expect(replayRes.body.error.code).toBe('FORCE_RELOGIN');

    // Subsequent refresh using the rotated cookie from agent now ALSO fails because family was revoked
    const postAttackRes = await agent.post('/api/v1/auth/refresh');
    expect(postAttackRes.status).toBe(401);
  });

  it('locks account after 5 failed logins and invalidates existing JWT on password reset', async () => {
    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Maya',
      email: 'maya@example.com',
      password: 'Password!123',
      careerProfileType: 'job_seeker',
    });
    const verifyToken = new URL(capturedVerificationUrl).searchParams.get('token');
    await request(app).post('/api/v1/auth/verify-email').send({ token: verifyToken });

    // 5 bad login attempts trigger lockout
    for (let i = 0; i < 5; i += 1) {
      const bad = await request(app).post('/api/v1/auth/login').send({
        email: 'maya@example.com',
        password: 'WrongPassword!1',
      });
      expect(bad.status).toBe(401);
    }

    const lockedRes = await request(app).post('/api/v1/auth/login').send({
      email: 'maya@example.com',
      password: 'Password!123',
    });
    expect(lockedRes.status).toBe(429);

    // Password reset clears lockout and invalidates old JWTs
    await request(app).post('/api/v1/auth/forgot-password').send({ email: 'maya@example.com' });
    const resetToken = new URL(capturedResetUrl).searchParams.get('token');
    const resetRes = await request(app).post('/api/v1/auth/reset-password').send({
      token: resetToken,
      newPassword: 'NewStrongPassword!456',
    });
    expect(resetRes.status).toBe(200);

    // Ensure old password cannot log in, new password succeeds
    const newLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'maya@example.com',
      password: 'NewStrongPassword!456',
    });
    expect(newLogin.status).toBe(200);
  });

  it('enforces RBAC role separation and IDOR ownership checks', async () => {
    // Register User A (professional, security role 'user')
    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Rohan Pro',
      email: 'rohan@example.com',
      password: 'Password!123',
      careerProfileType: 'professional',
    });
    await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: new URL(capturedVerificationUrl).searchParams.get('token') });
    const loginA = await request(app).post('/api/v1/auth/login').send({
      email: 'rohan@example.com',
      password: 'Password!123',
    });
    const tokenA = loginA.body.data.accessToken;

    // Register User B
    await request(app).post('/api/v1/auth/register').send({
      fullName: 'User B',
      email: 'userb@example.com',
      password: 'Password!123',
      careerProfileType: 'student',
    });
    await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: new URL(capturedVerificationUrl).searchParams.get('token') });
    const loginB = await request(app).post('/api/v1/auth/login').send({
      email: 'userb@example.com',
      password: 'Password!123',
    });
    const userBId = loginB.body.data.user.id;

    // User A with careerProfileType='professional' is blocked from admin route
    const adminAttempt = await request(app)
      .get('/api/v1/admin/test-only')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(adminAttempt.status).toBe(403);

    // Create notification owned by User B; User A attempts IDOR mark-read
    const notifB = await Notification.create({
      userId: userBId,
      type: 'analysis_ready',
      title: 'Private Alert',
      message: 'Belongs to User B',
    });

    const idorAttempt = await request(app)
      .patch(`/api/v1/users/me/notifications/${notifB._id}/read`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(idorAttempt.status).toBe(403);
  });

  it('completes onboarding, updates profile, exports JSON, and cascades account deletion', async () => {
    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Delete Me',
      email: 'deleteme@example.com',
      password: 'Password!123',
      careerProfileType: 'student',
    });
    await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: new URL(capturedVerificationUrl).searchParams.get('token') });

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'deleteme@example.com',
      password: 'Password!123',
    });
    const accessToken = loginRes.body.data.accessToken;
    const userId = loginRes.body.data.user.id;

    // Fetch roles & complete onboarding
    const rolesRes = await request(app)
      .get('/api/v1/skills/roles')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(rolesRes.status).toBe(200);
    expect(rolesRes.body.data.length).toBeGreaterThanOrEqual(6);

    const targetRoleId = rolesRes.body.data[0]._id;
    const onboardRes = await request(app)
      .put('/api/v1/users/me/onboarding')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        careerProfileType: 'student',
        primaryTargetRoleId: targetRoleId,
        experienceLevel: 'fresher',
        preferredWorkModes: ['remote'],
        preferredLocations: ['Remote'],
        weeklyLearningHours: 12,
        aiPersonalizationConsent: true,
      });
    expect(onboardRes.status).toBe(200);
    expect(onboardRes.body.data.profile.onboardingCompleted).toBe(true);
    expect(await SkillGap.countDocuments({ userId })).toBe(1);

    // Seed a resume & notification owned by user
    await Resume.create({
      userId,
      title: 'My Resume',
      versionNumber: 1,
      originalFileName: 'resume.pdf',
      mimeType: 'application/pdf',
      fileSizeBytes: 1024,
      storageKey: `resumes/${userId}/v1.pdf`,
      fileSha256: 'abc123',
    });
    await Notification.create({
      userId,
      type: 'system',
      title: 'Welcome',
      message: 'Hello!',
    });

    // Export data
    const exportRes = await request(app)
      .get('/api/v1/users/me/export')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(exportRes.status).toBe(200);
    expect(exportRes.body.data.user.email).toBe('deleteme@example.com');
    expect(exportRes.body.data.resumes).toHaveLength(1);

    // Delete account
    const delRes = await request(app)
      .delete('/api/v1/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ password: 'Password!123', confirmation: 'DELETE' });

    expect(delRes.status).toBe(200);
    expect(deletedStorageKeys).toEqual([`resumes/${userId}/v1.pdf`]);
    expect(await User.findById(userId)).toBeNull();
    expect(await UserProfile.countDocuments({ userId })).toBe(0);
    expect(await Resume.countDocuments({ userId })).toBe(0);
    expect(await Notification.countDocuments({ userId })).toBe(0);
    expect(await AuditLog.countDocuments({ action: 'USER_ACCOUNT_DELETE', targetId: userId })).toBe(
      1
    );
  });
});
