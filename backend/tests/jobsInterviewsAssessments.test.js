import { existsSync } from 'node:fs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import {
  AiUsageLog,
  Assessment,
  AssessmentAttempt,
  CareerScore,
  Interview,
  InterviewQuestion,
  JobRecommendation,
  SavedJob,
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
  MONGODB_URI: 'mongodb://localhost:27017/careerpilot_phase8_10_test',
  JWT_ACCESS_SECRET: 'phase8_10_access_secret_minimum_32_characters_long',
  JWT_REFRESH_SECRET: 'phase8_10_refresh_secret_minimum_32_characters_long',
  JWT_ACCESS_EXPIRY: '15m',
  JWT_REFRESH_EXPIRY: '7d',
  BCRYPT_SALT_ROUNDS: '10',
  COOKIE_SECURE: 'false',
  COOKIE_SAME_SITE: 'lax',
  PYTHON_SERVICE_URL: 'http://localhost:8000',
  PYTHON_SERVICE_TOKEN: 'phase8_10_internal_token_minimum_32_characters_long',
  STORAGE_BUCKET: 'careerpilot-resumes-test',
  EMAIL_PROVIDER: 'console',
  EMAIL_FROM: 'no-reply@careerpilot.local',
  AI_DAILY_USER_QUOTA: '4',
});

describe('Phases 8, 9 & 10: Jobs, Mock Interviews & Assessments (TASK-030, TASK-033, TASK-036)', () => {
  let mongoServer;
  let app;
  let matchJobsSpy;

  beforeAll(async () => {
    const systemBinary = LOCAL_SYSTEM_MONGOD_PATHS.find((p) => existsSync(p));
    mongoServer = await MongoMemoryServer.create(
      systemBinary ? { binary: { systemBinary } } : { binary: { version: '7.0.14' } }
    );
    await mongoose.connect(mongoServer.getUri(), { dbName: 'careerpilot_phase8_10_test' });
    await runSeed({ logger: { info: () => {} } });

    matchJobsSpy = vi.fn(async ({ candidateJobs }) => ({
      matches: candidateJobs.map((j, idx) => ({
        jobId: j.jobId,
        compatibilityScore: Math.max(20, 88 - idx * 7),
        matchedSkills: j.requiredSkills.slice(0, 2),
        missingSkills: j.requiredSkills.slice(2),
      })),
    }));

    const pythonClient = {
      checkHealth: vi.fn(async () => ({ status: 'reachable' })),
      matchJobs: matchJobsSpy,
      generateInterview: vi.fn(async ({ role, type, count }) => ({
        questions: Array.from({ length: count }).map((_, i) => ({
          orderIndex: i + 1,
          prompt: `Question ${i + 1} for ${role} (${type})`,
          rubricFocus: 'Architecture and correctness',
        })),
        companyPracticeNotice:
          type === 'company_practice'
            ? 'Practice Simulation — Not Official Company Questions'
            : null,
        tokenUsage: {
          provider: 'gemini',
          model: 'gemini-2.5-flash',
          prompt_tokens: 40,
          completion_tokens: 30,
          latency_ms: 120,
        },
      })),
      evaluateInterview: vi.fn(async () => ({
        rubricScores: {
          technicalCorrectness: 8.5,
          relevance: 9,
          completeness: 8,
          clarity: 8.5,
          problemSolving: 8,
          communication: 9,
        },
        questionScore: 85,
        feedback: 'Clear modular answer with good trade-off awareness.',
        suggestedAnswer: 'Include explicit rate limiting and compound indexing details.',
        followUpQuestion: 'How would you monitor latency regressions?',
        tokenUsage: {
          provider: 'gemini',
          model: 'gemini-2.5-flash',
          prompt_tokens: 55,
          completion_tokens: 35,
          latency_ms: 140,
        },
      })),
      evaluateAssessment: vi.fn(async ({ questionsWithKeys, userAnswers }) => {
        const ansMap = new Map(
          (userAnswers || []).map((a) => [a.questionId, a.selectedOptionIndex])
        );
        let correctCount = 0;
        const gradedAnswers = questionsWithKeys.map((q) => {
          const sel = ansMap.get(q.questionId) ?? null;
          const isCorrect = sel !== null && sel === q.correctOptionIndex;
          if (isCorrect) correctCount += 1;
          return {
            questionId: q.questionId,
            topic: q.topic,
            selectedOptionIndex: sel,
            correctOptionIndex: q.correctOptionIndex,
            isCorrect,
            explanation: q.explanation,
          };
        });
        const totalQuestions = questionsWithKeys.length;
        const scorePercent = Number(((correctCount / totalQuestions) * 100).toFixed(1));
        return {
          scorePercent,
          correctCount,
          totalQuestions,
          gradedAnswers,
          weakTopics: scorePercent < 60 ? [{ topic: 'REST Semantics', accuracyPercent: 0 }] : [],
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
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    await Promise.all([
      User.deleteMany({}),
      JobRecommendation.deleteMany({}),
      SavedJob.deleteMany({}),
      Interview.deleteMany({}),
      InterviewQuestion.deleteMany({}),
      AssessmentAttempt.deleteMany({}),
      UserSkill.deleteMany({}),
      AiUsageLog.deleteMany({}),
      CareerScore.deleteMany({}),
    ]);
  });

  async function createVerifiedUser(email) {
    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Phase Tester',
      email,
      password: 'StrongPassword!123',
      careerProfileType: 'student',
    });
    const userDoc = await User.findOne({ email });
    userDoc.isEmailVerified = true;
    await userDoc.save();

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email,
      password: 'StrongPassword!123',
    });
    return {
      userId: userDoc._id.toString(),
      accessToken: loginRes.body.data.accessToken,
    };
  }

  it('filters demo jobs by opportunityType=internship&workMode=remote, caches recommendations, and bookmarks', async () => {
    const user = await createVerifiedUser('jobs.user@example.com');

    const filteredRes = await request(app)
      .get('/api/v1/jobs?opportunityType=internship&workMode=remote')
      .set('Authorization', `Bearer ${user.accessToken}`);
    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.data.isDemoDataset).toBe(true);
    expect(filteredRes.body.data.jobs.length).toBeGreaterThan(0);
    for (const job of filteredRes.body.data.jobs) {
      expect(job.opportunityType).toBe('internship');
      expect(job.workMode).toBe('remote');
      expect(job.isDemoData).toBe(true);
    }

    // First call hits Python matcher; second uses TTL cache cleanly
    const rec1 = await request(app)
      .get('/api/v1/jobs/recommended')
      .set('Authorization', `Bearer ${user.accessToken}`);
    expect(rec1.status).toBe(200);
    expect(matchJobsSpy).toHaveBeenCalledTimes(1);

    const rec2 = await request(app)
      .get('/api/v1/jobs/recommended')
      .set('Authorization', `Bearer ${user.accessToken}`);
    expect(rec2.status).toBe(200);
    expect(matchJobsSpy).toHaveBeenCalledTimes(1);

    const targetJobId = rec1.body.data.jobs[0].id;
    const saveRes = await request(app)
      .post(`/api/v1/jobs/${targetJobId}/save`)
      .set('Authorization', `Bearer ${user.accessToken}`);
    expect(saveRes.status).toBe(200);
    expect(saveRes.body.data.saved).toBe(true);

    const savedList = await request(app)
      .get('/api/v1/jobs/saved')
      .set('Authorization', `Bearer ${user.accessToken}`);
    expect(savedList.body.data.jobs).toHaveLength(1);
    expect(savedList.body.data.jobs[0].isSaved).toBe(true);
  });

  it('manages mock interview lifecycle (company simulation, pause/resume, rubric eval, complete, quota)', async () => {
    const user = await createVerifiedUser('interview.user@example.com');

    const startRes = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({
        targetRoleTitle: 'Backend Developer',
        interviewType: 'company_practice',
        difficulty: 'medium',
        questionCount: 3,
        durationMinutes: 15,
        companyName: 'CloudScale',
      });
    expect(startRes.status).toBe(201);
    expect(startRes.body.data.interview.companyPracticeLabel).toContain(
      'Not Official Company Questions'
    );
    const interviewId = startRes.body.data.interview.id;
    const q1Id = startRes.body.data.questions[0].id;

    // Pause blocks answer submission until resumed
    await request(app)
      .post(`/api/v1/interviews/${interviewId}/pause`)
      .set('Authorization', `Bearer ${user.accessToken}`);
    const pausedSubmit = await request(app)
      .post(`/api/v1/interviews/${interviewId}/answer`)
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ questionId: q1Id, answerText: 'Draft answer' });
    expect(pausedSubmit.status).toBe(409);

    await request(app)
      .post(`/api/v1/interviews/${interviewId}/resume`)
      .set('Authorization', `Bearer ${user.accessToken}`);

    const evalRes = await request(app)
      .post(`/api/v1/interviews/${interviewId}/answer`)
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({
        questionId: q1Id,
        answerText: 'Use compound indexes and validate payloads with Zod.',
      });
    expect(evalRes.status).toBe(200);
    expect(evalRes.body.data.evaluation.questionScore).toBe(85);
    expect(evalRes.body.data.followUpQuestion).not.toBeNull();

    const completeRes = await request(app)
      .post(`/api/v1/interviews/${interviewId}/complete`)
      .set('Authorization', `Bearer ${user.accessToken}`);
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.interview.overallScore).toBe(85);

    const crs = await CareerScore.findOne({ userId: user.userId }).lean();
    expect(crs.pillars.interview.score).toBe(85);

    // Exhaust AI_DAILY_USER_QUOTA (configured = 4; we made 2 calls -> 2 more succeed, 5th returns 429)
    await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ targetRoleTitle: 'Frontend Developer', questionCount: 3 });
    await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ targetRoleTitle: 'Data Analyst', questionCount: 3 });

    const quotaBlocked = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ targetRoleTitle: 'ML Engineer', questionCount: 3 });
    expect(quotaBlocked.status).toBe(429);
    expect(quotaBlocked.body.error.code).toBe('AI_QUOTA_EXCEEDED');
  });

  it('strips answer keys on assessment /start, blocks duplicate submit (409), and upgrades verified skills', async () => {
    const user = await createVerifiedUser('assess.user@example.com');

    const catalogRes = await request(app)
      .get('/api/v1/assessments')
      .set('Authorization', `Bearer ${user.accessToken}`);
    expect(catalogRes.status).toBe(200);
    expect(catalogRes.body.data.assessments.length).toBeGreaterThanOrEqual(4);

    const targetAssessment = catalogRes.body.data.assessments[0];
    const startRes = await request(app)
      .post(`/api/v1/assessments/${targetAssessment.id}/start`)
      .set('Authorization', `Bearer ${user.accessToken}`);
    expect(startRes.status).toBe(201);
    const { attemptId, questions } = startRes.body.data;
    expect(questions.length).toBeGreaterThan(0);
    expect(questions[0].correctOptionIndex).toBeUndefined();
    expect(questions[0].explanation).toBeUndefined();

    // Fetch authoritative answers only in test DB to construct 100%-correct user submission
    const dbAssessment = await Assessment.findById(targetAssessment.id).lean();
    const correctSubmission = dbAssessment.questions.map((q) => ({
      questionId: q.questionId,
      selectedOptionIndex: q.correctOptionIndex,
    }));

    const submitRes = await request(app)
      .post(`/api/v1/assessments/attempts/${attemptId}/submit`)
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ answers: correctSubmission });
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.scorePercent).toBe(100);
    expect(submitRes.body.data.upgradedSkillsCount).toBeGreaterThan(0);

    // Linked skills are atomically upgraded to assessment_verified
    const verifiedSkills = await UserSkill.find({
      userId: user.userId,
      provenance: 'assessment_verified',
    }).lean();
    expect(verifiedSkills.length).toBe(dbAssessment.skillIds.length);

    // Duplicate submission rejected with 409 ALREADY_SUBMITTED
    const dupSubmit = await request(app)
      .post(`/api/v1/assessments/attempts/${attemptId}/submit`)
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ answers: correctSubmission });
    expect(dupSubmit.status).toBe(409);
    expect(dupSubmit.body.error.code).toBe('ALREADY_SUBMITTED');

    // Expired attempt rejected with 409 ATTEMPT_EXPIRED
    const expiredStart = await request(app)
      .post(`/api/v1/assessments/${targetAssessment.id}/start`)
      .set('Authorization', `Bearer ${user.accessToken}`);
    const expiredAttemptId = expiredStart.body.data.attemptId;
    await AssessmentAttempt.updateOne(
      { _id: expiredAttemptId },
      { $set: { expiresAt: new Date(Date.now() - 120 * 1000) } }
    );
    const lateSubmit = await request(app)
      .post(`/api/v1/assessments/attempts/${expiredAttemptId}/submit`)
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ answers: [] });
    expect(lateSubmit.status).toBe(409);
    expect(lateSubmit.body.error.code).toBe('ATTEMPT_EXPIRED');
  });
});
