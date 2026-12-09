import { existsSync } from 'node:fs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import {
  Application,
  AuditLog,
  CareerRole,
  CareerScore,
  Conversation,
  Job,
  Message,
  Notification,
  Roadmap,
  RoadmapProgress,
  User,
  UserFeedback,
  UserProfile,
} from '../src/models/index.js';
import { computeWeightedReadinessFromPillars } from '../src/modules/readiness/readiness.service.js';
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
  MONGODB_URI: 'mongodb://localhost:27017/careerpilot_phase11_13_test',
  JWT_ACCESS_SECRET: 'phase11_13_access_secret_minimum_32_characters_long',
  JWT_REFRESH_SECRET: 'phase11_13_refresh_secret_minimum_32_characters_long',
  JWT_ACCESS_EXPIRY: '15m',
  JWT_REFRESH_EXPIRY: '7d',
  BCRYPT_SALT_ROUNDS: '10',
  COOKIE_SECURE: 'false',
  COOKIE_SAME_SITE: 'lax',
  PYTHON_SERVICE_URL: 'http://localhost:8000',
  PYTHON_SERVICE_TOKEN: 'phase11_13_internal_token_minimum_32_characters_long',
  STORAGE_BUCKET: 'careerpilot-resumes-test',
  EMAIL_PROVIDER: 'console',
  EMAIL_FROM: 'no-reply@careerpilot.local',
});

describe('Phases 11, 12 & 13: Roadmaps, CRS, Dashboard, Kanban, Chat, Feedback, Admin & Swagger', () => {
  let mongoServer;
  let app;
  let capturedChatContexts;

  beforeAll(async () => {
    const systemBinary = LOCAL_SYSTEM_MONGOD_PATHS.find((p) => existsSync(p));
    mongoServer = await MongoMemoryServer.create(
      systemBinary ? { binary: { systemBinary } } : { binary: { version: '7.0.14' } }
    );
    await mongoose.connect(mongoServer.getUri(), { dbName: 'careerpilot_phase11_13_test' });
    await runSeed({ logger: { info: () => {} } });

    capturedChatContexts = [];
    const pythonClient = {
      checkHealth: vi.fn(async () => ({ status: 'reachable' })),
      generateRoadmap: vi.fn(async ({ targetRole, durationDays }) => ({
        durationDays,
        milestones: [
          {
            weekNumber: 1,
            title: `Week 1: ${targetRole} Core`,
            focusSkills: ['Docker'],
            projectBrief: 'Build containerized API',
            resources: [
              {
                title: 'Docker Docs',
                provider: 'docs.docker.com',
                searchQueryOrVerifiedUrl: 'https://docs.docker.com/get-started/',
              },
            ],
          },
        ],
        dailyTasks: [
          { weekNumber: 1, dayNumber: 1, taskTitle: 'Study Dockerfiles', taskType: 'study' },
          { weekNumber: 1, dayNumber: 2, taskTitle: 'Build API container', taskType: 'project' },
        ],
        tokenUsage: { provider: 'none', model: 'deterministic' },
      })),
      respondChat: vi.fn(async ({ consentedContext }) => {
        capturedChatContexts.push(consentedContext);
        return {
          reply: consentedContext?.targetRole
            ? `Tailored advice for ${consentedContext.targetRole}`
            : 'General preparation advice without profile context.',
          contextModulesUsed: consentedContext?.targetRole ? ['career_profile'] : [],
          tokenUsage: { provider: 'none', model: 'deterministic' },
        };
      }),
    };

    app = createApp(testConfig, {
      skipRateLimits: true,
      pythonClient,
      emailClient: { sendMail: vi.fn(async () => ({ delivered: true })) },
    });
  }, 60000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) await mongoServer.stop();
  });

  beforeEach(async () => {
    capturedChatContexts = [];
    await Promise.all([
      User.deleteMany({}),
      UserProfile.deleteMany({}),
      Roadmap.deleteMany({}),
      RoadmapProgress.deleteMany({}),
      CareerScore.deleteMany({}),
      Application.deleteMany({}),
      Conversation.deleteMany({}),
      Message.deleteMany({}),
      UserFeedback.deleteMany({}),
      AuditLog.deleteMany({}),
      Notification.deleteMany({}),
    ]);
  });

  async function createVerifiedUser(email, role = 'user') {
    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Phase11_13 Tester',
      email,
      password: 'StrongPassword!123',
      careerProfileType: 'student',
    });
    const userDoc = await User.findOne({ email });
    userDoc.isEmailVerified = true;
    userDoc.role = role;
    await userDoc.save();

    const backendRole = await CareerRole.findOne({ slug: 'backend-developer' }).lean();
    await UserProfile.updateOne(
      { userId: userDoc._id },
      {
        $set: {
          primaryTargetRoleId: backendRole._id,
          onboardingCompleted: true,
          aiPersonalizationConsent: true,
        },
      }
    );

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email,
      password: 'StrongPassword!123',
    });
    return { userId: userDoc._id.toString(), accessToken: loginRes.body.data.accessToken };
  }

  it('validates deterministic CRS edge cases for 0, 2, 4, and 5 evaluated pillars (AC-025)', () => {
    const empty = computeWeightedReadinessFromPillars();
    expect(empty.readinessScore).toBeNull();
    expect(empty.pillars.ats.evaluated).toBe(false);

    const two = computeWeightedReadinessFromPillars({
      atsScore: 80,
      skillCompatibilityScore: 60,
    });
    // (80*0.25 + 60*0.30) / 0.55 = 38 / 0.55 = 69.1
    expect(two.readinessScore).toBe(69.1);
    expect(two.readinessStatus).toBe('provisional');

    const four = computeWeightedReadinessFromPillars({
      atsScore: 74,
      skillCompatibilityScore: 62,
      assessmentScore: 85,
      interviewScore: 76,
    });
    // (74*0.25 + 62*0.30 + 85*0.20 + 76*0.15) / 0.90 = 72.8
    expect(four.readinessScore).toBe(72.8);
    expect(four.readinessStatus).toBe('provisional');
    expect(four.pillars.portfolio.evaluated).toBe(false);
    expect(four.pillars.portfolio.score).toBeNull();

    const five = computeWeightedReadinessFromPillars({
      atsScore: 80,
      skillCompatibilityScore: 80,
      assessmentScore: 80,
      interviewScore: 80,
      portfolioScore: 80,
    });
    expect(five.readinessScore).toBe(80);
    expect(five.readinessStatus).toBe('complete');
  });

  it('generates async roadmap, guards atomic task toggle, serves dashboard & CRS endpoints', async () => {
    const user = await createVerifiedUser('roadmap.user@example.com');

    const genRes = await request(app)
      .post('/api/v1/roadmaps/generate')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ durationDays: 30, weeklyHoursBudget: 12 });
    expect(genRes.status).toBe(202);

    await app.locals.roadmapsService.waitForPendingJobs();

    const activeRes = await request(app)
      .get('/api/v1/roadmaps/active')
      .set('Authorization', `Bearer ${user.accessToken}`);
    expect(activeRes.status).toBe(200);
    expect(activeRes.body.data.roadmap.status).toBe('active');
    expect(activeRes.body.data.tasks).toHaveLength(2);

    const roadmapId = activeRes.body.data.roadmap.id;
    const taskId = activeRes.body.data.tasks[0].id;

    // Toggle task completed twice -> atomic guard ensures completedTasksCount stays 1 (no double $inc)
    const t1 = await request(app)
      .patch(`/api/v1/roadmaps/${roadmapId}/tasks/${taskId}`)
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ isCompleted: true });
    expect(t1.status).toBe(200);
    expect(t1.body.data.completedTasksCount).toBe(1);

    const t1Repeat = await request(app)
      .patch(`/api/v1/roadmaps/${roadmapId}/tasks/${taskId}`)
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ isCompleted: true });
    expect(t1Repeat.body.data.completedTasksCount).toBe(1);

    // Dashboard & CRS endpoints aggregate cleanly
    const [dashRes, crsRes] = await Promise.all([
      request(app)
        .get('/api/v1/users/me/dashboard')
        .set('Authorization', `Bearer ${user.accessToken}`),
      request(app)
        .get('/api/v1/career-readiness')
        .set('Authorization', `Bearer ${user.accessToken}`),
    ]);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.learningProgress.completedTasksCount).toBe(1);
    expect(crsRes.status).toBe(200);
    expect(crsRes.body.data.nextBestActions.length).toBeGreaterThan(0);
  });

  it('tracks applications with statusHistory, enforces consent in chat, and audits admin mutations + Swagger', async () => {
    const candidate = await createVerifiedUser('candidate.p13@example.com', 'user');
    const admin = await createVerifiedUser('admin.p13@example.com', 'admin');
    const sampleJob = await Job.findOne({ status: 'active' }).lean();

    // Application tracker lifecycle + duplicate jobId rejection
    const createAppRes = await request(app)
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${candidate.accessToken}`)
      .send({
        jobId: sampleJob._id.toString(),
        companyName: sampleJob.companyName,
        roleTitle: sampleJob.title,
        status: 'applied',
      });
    expect(createAppRes.status).toBe(201);
    const appId = createAppRes.body.data.application.id;

    const dupAppRes = await request(app)
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${candidate.accessToken}`)
      .send({
        jobId: sampleJob._id.toString(),
        companyName: sampleJob.companyName,
        roleTitle: sampleJob.title,
      });
    expect(dupAppRes.status).toBe(409);

    const patchAppRes = await request(app)
      .patch(`/api/v1/applications/${appId}`)
      .set('Authorization', `Bearer ${candidate.accessToken}`)
      .send({ status: 'interview_scheduled', notes: 'Technical round Friday 10 AM' });
    expect(patchAppRes.status).toBe(200);
    expect(patchAppRes.body.data.application.statusHistory).toHaveLength(2);
    expect(patchAppRes.body.data.application.statusHistory[1].toStatus).toBe('interview_scheduled');

    // Chat omits PII & honors aiPersonalizationConsent toggle
    const convRes = await request(app)
      .post('/api/v1/chat/conversations')
      .set('Authorization', `Bearer ${candidate.accessToken}`)
      .send({ title: 'Prep Chat' });
    const convId = convRes.body.data.conversation.id;

    await request(app)
      .post(`/api/v1/chat/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${candidate.accessToken}`)
      .send({ content: 'How am I doing?' });
    expect(capturedChatContexts[0].targetRole).toBe('Backend Developer');
    expect(capturedChatContexts[0].email).toBeUndefined();

    await request(app)
      .patch('/api/v1/users/me/profile')
      .set('Authorization', `Bearer ${candidate.accessToken}`)
      .send({ aiPersonalizationConsent: false });

    await request(app)
      .post(`/api/v1/chat/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${candidate.accessToken}`)
      .send({ content: 'How am I doing now?' });
    expect(capturedChatContexts[1]).toEqual({});

    // Feedback & Admin RBAC + AuditLog validation
    const fbRes = await request(app)
      .post('/api/v1/feedback')
      .set('Authorization', `Bearer ${candidate.accessToken}`)
      .send({
        category: 'feature_request',
        module: 'roadmaps',
        subject: 'Calendar export',
        message: 'Would love iCal export for daily tasks.',
      });
    expect(fbRes.status).toBe(201);

    const nonAdminBlock = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${candidate.accessToken}`);
    expect(nonAdminBlock.status).toBe(403);

    const missingReason = await request(app)
      .patch(`/api/v1/admin/users/${candidate.userId}`)
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({ accountStatus: 'suspended' });
    expect(missingReason.status).toBe(400);

    const auditedUpdate = await request(app)
      .patch(`/api/v1/admin/users/${candidate.userId}`)
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({ accountStatus: 'suspended', reason: 'Temporary test moderation audit check' });
    expect(auditedUpdate.status).toBe(200);
    expect(await AuditLog.countDocuments({ action: 'ADMIN_USER_UPDATE' })).toBe(1);

    const docsRes = await request(app).get('/api/v1/docs.json');
    expect(docsRes.status).toBe(200);
    expect(docsRes.body.openapi).toBe('3.0.3');
    expect(docsRes.body.paths['/roadmaps/generate']).toBeDefined();
  });
});
