import { existsSync } from 'node:fs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import {
  CareerRole,
  CareerScore,
  Notification,
  Resume,
  ResumeAnalysis,
  Skill,
  User,
  UserSkill,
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
  MONGODB_URI: 'mongodb://localhost:27017/careerpilot_phase6_7_test',
  JWT_ACCESS_SECRET: 'phase6_7_access_secret_minimum_32_characters_long',
  JWT_REFRESH_SECRET: 'phase6_7_refresh_secret_minimum_32_characters_long',
  JWT_ACCESS_EXPIRY: '15m',
  JWT_REFRESH_EXPIRY: '7d',
  BCRYPT_SALT_ROUNDS: '10',
  COOKIE_SECURE: 'false',
  COOKIE_SAME_SITE: 'lax',
  PYTHON_SERVICE_URL: 'http://localhost:8000',
  PYTHON_SERVICE_TOKEN: 'phase6_7_internal_token_minimum_32_characters_long',
  STORAGE_BUCKET: 'careerpilot-resumes-test',
  EMAIL_PROVIDER: 'console',
  EMAIL_FROM: 'no-reply@careerpilot.local',
});

const SAMPLE_PDF_BUFFER = Buffer.from(
  '%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n% Mock valid PDF header for integration testing\n',
  'utf8'
);

describe('Phase 6 & 7: Resumes, Async ATS, Skill Provenance & Gap Analysis (TASK-024, TASK-027)', () => {
  let mongoServer;
  let app;
  let storageObjects;
  let mockAnalysisScore;
  let pythonCalls;

  beforeAll(async () => {
    const systemBinary = LOCAL_SYSTEM_MONGOD_PATHS.find((p) => existsSync(p));
    mongoServer = await MongoMemoryServer.create(
      systemBinary ? { binary: { systemBinary } } : { binary: { version: '7.0.14' } }
    );
    await mongoose.connect(mongoServer.getUri(), { dbName: 'careerpilot_phase6_7_test' });
    await runSeed({ logger: { info: () => {} } });

    storageObjects = new Map();
    mockAnalysisScore = 74;
    pythonCalls = { parse: 0, analyze: 0, gap: 0 };

    const storageClient = {
      uploadPrivateFile: vi.fn(async ({ key, body }) => {
        storageObjects.set(key, Buffer.from(body));
        return { bucket: 'test', key };
      }),
      getPrivateFileBuffer: vi.fn(async (key) => {
        return storageObjects.get(key) || SAMPLE_PDF_BUFFER;
      }),
      getSignedDownloadUrl: vi.fn(
        async (key) => `https://signed.example.local/${encodeURIComponent(key)}`
      ),
      deletePrivateFile: vi.fn(async (key) => {
        storageObjects.delete(key);
      }),
    };

    const pythonClient = {
      checkHealth: vi.fn(async () => ({
        status: 'reachable',
        modelsLoaded: { spacy: true, minilm: true },
      })),
      parseResume: vi.fn(async () => {
        pythonCalls.parse += 1;
        return {
          rawText: 'Built REST APIs using Node.js, Express.js, and ReactJS with MongoDB.',
          mimeType: 'application/pdf',
          sections: {
            summary: 'Software Developer',
            skills: 'Node.js, Express.js, ReactJS, MongoDB',
            experience: '- Built REST APIs.',
            projects: '- CareerPilot SaaS',
            education: 'B.Tech CS',
            detectedHeaders: ['summary', 'skills', 'experience', 'projects', 'education'],
            missingRecommendedSections: [],
          },
          contactFlags: { hasEmail: true, hasPhone: true, hasLinkedin: false, hasGithub: true },
          layoutMetrics: {
            pageCount: 1,
            isMultiColumn: false,
            isImageOnly: false,
            textLength: 420,
            wordCount: 140,
            bulletCount: 4,
          },
        };
      }),
      analyzeResume: vi.fn(async ({ jobDescription }) => {
        pythonCalls.analyze += 1;
        const score = mockAnalysisScore;
        return {
          analysisMode: jobDescription ? 'job_specific' : 'general_quality',
          disclaimer:
            'Estimated ATS compatibility score for preparation only; employer systems vary.',
          estimatedAtsScore: score,
          scoreBreakdown: {
            keywordRelevance: { score: score - 4, weight: 0.3 },
            skillsCompatibility: { score: score + 4, weight: 0.25 },
            formattingParseability: { score: 90, weight: 0.2 },
            experienceRelevance: { score: 68, weight: 0.15 },
            sectionCompleteness: { score: 85, weight: 0.1 },
          },
          extractedSkills: [
            {
              canonicalName: 'React',
              slug: 'react',
              category: 'framework',
              matchedAliases: ['ReactJS'],
            },
            {
              canonicalName: 'Node.js',
              slug: 'nodejs',
              category: 'framework',
              matchedAliases: ['Node.js'],
            },
          ],
          matchedKeywords: ['Node.js', 'React'],
          missingKeywords: jobDescription ? ['Docker', 'Redis'] : [],
          formattingIssues: [],
          bulletSuggestions: [
            {
              originalSnippet: 'Built REST APIs.',
              issue: 'Lacks measurable scale metrics.',
              improvedSuggestion: 'Engineered Express REST APIs handling [X] req/s with MongoDB.',
            },
          ],
          tokenUsage: {
            provider: 'none',
            model: 'deterministic',
            prompt_tokens: 0,
            completion_tokens: 0,
          },
        };
      }),
      analyzeSkillGaps: vi.fn(async ({ roleRequirements, userSkills }) => {
        pythonCalls.gap += 1;
        const userSlugs = new Set((userSkills || []).map((u) => u.slug));
        const matchedSkills = [];
        const missingMandatory = [];
        const missingOptional = [];

        roleRequirements.forEach((req) => {
          if (userSlugs.has(req.slug)) {
            const matchedUser = userSkills.find((u) => u.slug === req.slug);
            matchedSkills.push({
              skillId: req.skillId,
              provenance: matchedUser.provenance,
              userLevel: matchedUser.proficiencyLevel,
              targetLevel: req.targetLevel,
            });
          } else if (req.importance === 'mandatory') {
            missingMandatory.push({
              skillId: req.skillId,
              priorityRank: missingMandatory.length + 1,
              recommendedResources: [
                {
                  label: `${req.canonicalName} Documentation`,
                  searchQuery: `${req.canonicalName} official documentation`,
                  focus: 'Core fundamentals',
                },
              ],
            });
          } else {
            missingOptional.push({
              skillId: req.skillId,
              priorityRank: 100 + missingOptional.length + 1,
            });
          }
        });

        const total = roleRequirements.length || 1;
        const compatibilityPercent = Number(((matchedSkills.length / total) * 100).toFixed(1));
        return {
          compatibilityPercent,
          matchedSkills,
          missingMandatory,
          missingOptional,
          recommendedProjects: [
            {
              title: 'Production Backend Capstone',
              description: 'Build containerized APIs addressing remaining mandatory skills.',
              targetSkills: ['Docker'],
            },
          ],
        };
      }),
    };

    app = createApp(testConfig, {
      skipRateLimits: true,
      storageClient,
      pythonClient,
      emailClient: { sendMail: vi.fn(async () => ({ delivered: true })) },
    });
  }, 60000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    storageObjects.clear();
    mockAnalysisScore = 74;
    pythonCalls = { parse: 0, analyze: 0, gap: 0 };
    await Promise.all([
      User.deleteMany({}),
      Resume.deleteMany({}),
      ResumeAnalysis.deleteMany({}),
      UserSkill.deleteMany({}),
      Notification.deleteMany({}),
      CareerScore.deleteMany({}),
    ]);
  });

  async function registerAndLogin(email) {
    let verificationToken;
    // Register & directly verify user token cleanly via test setup
    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Test Candidate',
      email,
      password: 'StrongPassword!123',
      careerProfileType: 'student',
    });
    const userDoc = await User.findOne({ email }).select('+emailVerificationTokenHash');
    userDoc.isEmailVerified = true;
    userDoc.emailVerificationTokenHash = undefined;
    await userDoc.save();
    void verificationToken;

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email,
      password: 'StrongPassword!123',
    });
    return {
      userId: userDoc._id.toString(),
      accessToken: loginRes.body.data.accessToken,
    };
  }

  it('uploads PDF (202 Accepted), completes async ATS polling, enforces IDOR, compares versions, and triggers notification', async () => {
    const userA = await registerAndLogin('candidate.a@example.com');
    const userB = await registerAndLogin('candidate.b@example.com');

    // Reject disguised executable claiming PDF extension/mime
    const fakeExe = await request(app)
      .post('/api/v1/resumes/upload')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .attach('file', Buffer.from('MZ_FAKE_EXECUTABLE_BYTES'), {
        filename: 'malware.pdf',
        contentType: 'application/pdf',
      });
    expect(fakeExe.status).toBe(400);
    expect(fakeExe.body.error.code).toBe('INVALID_FILE_TYPE');

    // Upload v1 with Idempotency-Key
    const uploadV1 = await request(app)
      .post('/api/v1/resumes/upload')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .set('Idempotency-Key', 'idem-v1-key')
      .field('title', 'Backend Resume v1')
      .attach('file', SAMPLE_PDF_BUFFER, {
        filename: 'resume-v1.pdf',
        contentType: 'application/pdf',
      });
    expect(uploadV1.status).toBe(202);
    expect(uploadV1.body.data.versionNumber).toBe(1);
    const v1Id = uploadV1.body.data.resumeId;

    // Duplicate idempotency key returns same resumeId cleanly
    const dupUpload = await request(app)
      .post('/api/v1/resumes/upload')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .set('Idempotency-Key', 'idem-v1-key')
      .attach('file', SAMPLE_PDF_BUFFER, {
        filename: 'resume-v1.pdf',
        contentType: 'application/pdf',
      });
    expect(dupUpload.status).toBe(202);
    expect(dupUpload.body.data.resumeId).toBe(v1Id);

    await app.locals.resumesService.waitForPendingJobs();

    // Poll v1 analysis -> completed + notification + provisional CRS
    const v1Report = await request(app)
      .get(`/api/v1/resumes/${v1Id}/analysis`)
      .set('Authorization', `Bearer ${userA.accessToken}`);
    expect(v1Report.status).toBe(200);
    expect(v1Report.body.data.status).toBe('completed');
    expect(v1Report.body.data.estimatedAtsScore).toBe(74);
    expect(v1Report.body.data.disclaimer).toContain('preparation only');

    const notifCount = await Notification.countDocuments({
      userId: userA.userId,
      type: 'analysis_ready',
    });
    expect(notifCount).toBe(1);

    const crs = await CareerScore.findOne({ userId: userA.userId }).lean();
    expect(crs.readinessStatus).toBe('provisional');
    expect(crs.pillars.ats.score).toBe(74);

    // IDOR: User B cannot inspect or delete User A's resume
    const idorRead = await request(app)
      .get(`/api/v1/resumes/${v1Id}`)
      .set('Authorization', `Bearer ${userB.accessToken}`);
    expect(idorRead.status).toBe(403);

    // Upload v2 with JD and improved score 86 -> compare versions
    mockAnalysisScore = 86;
    const uploadV2 = await request(app)
      .post('/api/v1/resumes/upload')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .field('title', 'Backend Resume v2')
      .field(
        'jobDescriptionText',
        'Seeking Node.js and Docker engineer with React and MongoDB skills.'
      )
      .attach('file', SAMPLE_PDF_BUFFER, {
        filename: 'resume-v2.pdf',
        contentType: 'application/pdf',
      });
    expect(uploadV2.status).toBe(202);
    expect(uploadV2.body.data.versionNumber).toBe(2);
    const v2Id = uploadV2.body.data.resumeId;

    await app.locals.resumesService.waitForPendingJobs();

    const compareRes = await request(app)
      .get(`/api/v1/resumes/compare?baseId=${v1Id}&targetId=${v2Id}`)
      .set('Authorization', `Bearer ${userA.accessToken}`);
    expect(compareRes.status).toBe(200);
    expect(compareRes.body.data.overallDelta).toBe(12);
    expect(compareRes.body.data.dimensionDeltas.keywordRelevance.delta).toBe(12);

    // Signed download URL check + delete
    const detailRes = await request(app)
      .get(`/api/v1/resumes/${v2Id}`)
      .set('Authorization', `Bearer ${userA.accessToken}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.resume.downloadUrl).toContain('https://signed.example.local/');

    const delRes = await request(app)
      .delete(`/api/v1/resumes/${v1Id}`)
      .set('Authorization', `Bearer ${userA.accessToken}`);
    expect(delRes.status).toBe(200);
    expect(await Resume.countDocuments({ userId: userA.userId })).toBe(1);
  });

  it('reaps stale processing resume analyses after 120s timeout', async () => {
    const userA = await registerAndLogin('stale.user@example.com');
    const resume = await Resume.create({
      userId: userA.userId,
      title: 'Stale Resume',
      versionNumber: 1,
      originalFileName: 'stale.pdf',
      mimeType: 'application/pdf',
      fileSizeBytes: 512,
      storageKey: 'resumes/stale.pdf',
      fileSha256: 'abc123',
    });
    const staleDate = new Date(Date.now() - 180 * 1000);
    await ResumeAnalysis.create({
      userId: userA.userId,
      resumeId: resume._id,
      analysisMode: 'general_quality',
      status: 'processing',
      startedAt: staleDate,
    });

    const reportRes = await request(app)
      .get(`/api/v1/resumes/${resume._id.toString()}/analysis`)
      .set('Authorization', `Bearer ${userA.accessToken}`);
    expect(reportRes.status).toBe(200);
    expect(reportRes.body.data.status).toBe('failed');
    expect(reportRes.body.data.errorMessage).toContain('timed out');
  });

  it('enforces skill provenance hierarchy (assessment_verified never downgraded) and gap ranking', async () => {
    const userA = await registerAndLogin('skills.user@example.com');
    const reactSkill = await Skill.findOne({ slug: 'react' }).lean();
    const sqlSkill = await Skill.findOne({ slug: 'sql' }).lean();
    const backendRole = await CareerRole.findOne({ slug: 'backend-developer' }).lean();

    // Verify GET /api/v1/skills taxonomy & roles search
    const searchRes = await request(app)
      .get('/api/v1/skills?q=react')
      .set('Authorization', `Bearer ${userA.accessToken}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.skills.some((s) => s.slug === 'react')).toBe(true);

    // Self-report React & SQL
    const addReact = await request(app)
      .post('/api/v1/skills/my-skills')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .send({ skillId: reactSkill._id.toString(), proficiencyLevel: 3 });
    expect(addReact.status).toBe(200);
    expect(addReact.body.data.skill.provenance).toBe('self_reported');

    await request(app)
      .post('/api/v1/skills/my-skills')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .send({ skillId: sqlSkill._id.toString(), proficiencyLevel: 2 });

    // Upgrade React to assessment_verified (simulating assessment completion)
    await UserSkill.updateOne(
      { userId: userA.userId, skillId: reactSkill._id },
      { $set: { provenance: 'assessment_verified', proficiencyLevel: 5, verifiedScore: 95 } }
    );

    // Attempting self-report update must NOT downgrade assessment_verified
    const selfUpdateAfterVerify = await request(app)
      .post('/api/v1/skills/my-skills')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .send({ skillId: reactSkill._id.toString(), proficiencyLevel: 1 });
    expect(selfUpdateAfterVerify.status).toBe(200);
    expect(selfUpdateAfterVerify.body.data.skill.provenance).toBe('assessment_verified');
    expect(selfUpdateAfterVerify.body.data.skill.proficiencyLevel).toBe(5);

    // Uploading a resume containing ReactJS must NOT downgrade assessment_verified either
    await request(app)
      .post('/api/v1/resumes/upload')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .attach('file', SAMPLE_PDF_BUFFER, {
        filename: 'verify-check.pdf',
        contentType: 'application/pdf',
      });
    await app.locals.resumesService.waitForPendingJobs();

    const verifiedReactAfterResume = await UserSkill.findOne({
      userId: userA.userId,
      skillId: reactSkill._id,
    }).lean();
    expect(verifiedReactAfterResume.provenance).toBe('assessment_verified');

    // Deleting assessment_verified skill returns 409 CONFLICT, while deleting self_reported succeeds
    const deleteVerified = await request(app)
      .delete(`/api/v1/skills/my-skills/${reactSkill._id.toString()}`)
      .set('Authorization', `Bearer ${userA.accessToken}`);
    expect(deleteVerified.status).toBe(409);

    const deleteSelf = await request(app)
      .delete(`/api/v1/skills/my-skills/${sqlSkill._id.toString()}`)
      .set('Authorization', `Bearer ${userA.accessToken}`);
    expect(deleteSelf.status).toBe(200);

    // Run skill gap analysis for Backend Developer
    const gapRes = await request(app)
      .post('/api/v1/skills/gap-analysis')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .send({ careerRoleId: backendRole._id.toString() });
    expect(gapRes.status).toBe(200);
    expect(gapRes.body.data.missingMandatorySkills.length).toBeGreaterThan(0);
    expect(gapRes.body.data.recommendedProjects.length).toBeGreaterThan(0);

    const getGapRes = await request(app)
      .get(`/api/v1/skills/gap-analysis/${backendRole._id.toString()}`)
      .set('Authorization', `Bearer ${userA.accessToken}`);
    expect(getGapRes.status).toBe(200);
    expect(getGapRes.body.data.careerRole.slug).toBe('backend-developer');
  });
});
