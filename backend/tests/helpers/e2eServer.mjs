import { existsSync } from 'node:fs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../../src/app.js';
import { parseEnv } from '../../src/config/env.js';
import { User } from '../../src/models/index.js';
import { runSeed } from '../../src/scripts/seed.js';

const LOCAL_SYSTEM_MONGOD_PATHS = [
  process.env.MONGO_SYSTEM_BINARY,
  'C:\\Program Files\\MongoDB\\Server\\9.0\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe',
].filter(Boolean);

const port = Number(process.env.E2E_PORT || 5055);
const config = parseEnv({
  NODE_ENV: 'test',
  PORT: String(port),
  FRONTEND_URL: 'http://127.0.0.1:4173',
  CORS_ALLOWED_ORIGINS: 'http://127.0.0.1:4173,http://localhost:4173,http://localhost:5173',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/careerpilot_e2e',
  JWT_ACCESS_SECRET: 'e2e_harness_access_secret_minimum_32_characters_long',
  JWT_REFRESH_SECRET: 'e2e_harness_refresh_secret_minimum_32_characters_long',
  JWT_ACCESS_EXPIRY: '15m',
  JWT_REFRESH_EXPIRY: '7d',
  BCRYPT_SALT_ROUNDS: '10',
  COOKIE_SECURE: 'false',
  COOKIE_SAME_SITE: 'lax',
  PYTHON_SERVICE_URL: 'http://127.0.0.1:8000',
  PYTHON_SERVICE_TOKEN: 'e2e_harness_internal_token_minimum_32_characters_long',
  STORAGE_BUCKET: 'careerpilot-e2e-bucket',
  EMAIL_PROVIDER: 'console',
  EMAIL_FROM: 'no-reply@careerpilot.local',
  LOG_LEVEL: 'error',
});

async function start() {
  const systemBinary = LOCAL_SYSTEM_MONGOD_PATHS.find((p) => existsSync(p));
  const mongoServer = await MongoMemoryServer.create(
    systemBinary ? { binary: { systemBinary } } : { binary: { version: '7.0.14' } }
  );
  await mongoose.connect(mongoServer.getUri(), { dbName: 'careerpilot_e2e' });
  await runSeed({ logger: { info: () => {} } });
  await Promise.all(Object.values(mongoose.models).map((model) => model.syncIndexes()));

  const verificationTokens = new Map();
  const storageObjects = new Map();

  const emailClient = {
    sendVerificationEmail: async ({ to, verificationUrl }) => {
      const token = new URL(verificationUrl).searchParams.get('token');
      verificationTokens.set(to.toLowerCase(), token);
    },
    sendPasswordResetEmail: async () => {},
  };

  const storageClient = {
    uploadPrivateFile: async ({ key, body }) => {
      storageObjects.set(key, Buffer.from(body));
      return { bucket: 'e2e', key };
    },
    getPrivateFileBuffer: async (key) => storageObjects.get(key) || Buffer.from('%PDF-1.4\n'),
    getSignedDownloadUrl: async (key) =>
      `http://127.0.0.1:${port}/signed/${encodeURIComponent(key)}`,
    deletePrivateFile: async (key) => {
      storageObjects.delete(key);
    },
  };

  const pythonClient = {
    checkHealth: async () => ({
      status: 'reachable',
      modelsLoaded: { spacy: true, minilm: true },
    }),
    parseResume: async () => ({
      rawText: 'Engineered REST APIs with Node.js, Express, ReactJS, MongoDB, and Docker.',
      mimeType: 'application/pdf',
      sections: {
        summary: 'Software Developer',
        skills: 'Node.js, Express, ReactJS, MongoDB, Docker',
        experience: '- Engineered scalable REST services reducing latency by 35%.',
        projects: '- CareerPilot Platform',
        education: 'B.Tech Computer Science',
        detectedHeaders: ['summary', 'skills', 'experience', 'projects', 'education'],
        missingRecommendedSections: [],
      },
      contactFlags: { hasEmail: true, hasPhone: true, hasLinkedin: true, hasGithub: true },
      layoutMetrics: {
        pageCount: 1,
        isMultiColumn: false,
        isImageOnly: false,
        textLength: 480,
        wordCount: 145,
        bulletCount: 5,
      },
    }),
    analyzeResume: async ({ jobDescription }) => ({
      analysisMode: jobDescription ? 'job_specific' : 'general_quality',
      disclaimer: 'Estimated ATS compatibility score for preparation only; employer systems vary.',
      estimatedAtsScore: 78,
      scoreBreakdown: {
        keywordRelevance: { score: 76, weight: 0.3 },
        skillsCompatibility: { score: 82, weight: 0.25 },
        formattingParseability: { score: 90, weight: 0.2 },
        experienceRelevance: { score: 70, weight: 0.15 },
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
      matchedKeywords: ['Node.js', 'React', 'MongoDB'],
      missingKeywords: jobDescription ? ['Kubernetes'] : [],
      formattingIssues: [],
      bulletSuggestions: [
        {
          originalSnippet: 'Built APIs.',
          issue: 'Missing measurable latency/scale metrics.',
          improvedSuggestion: 'Engineered Node.js REST APIs cutting p95 latency by 35%.',
        },
      ],
      tokenUsage: {
        provider: 'none',
        model: 'deterministic',
        prompt_tokens: 0,
        completion_tokens: 0,
      },
    }),
    analyzeSkillGaps: async ({ roleRequirements = [], userSkills = [] }) => {
      const userSlugs = new Set(userSkills.map((u) => u.slug));
      const matchedSkills = [];
      const missingMandatory = [];
      const missingOptional = [];

      roleRequirements.forEach((req) => {
        if (userSlugs.has(req.slug)) {
          const u = userSkills.find((item) => item.slug === req.slug);
          matchedSkills.push({
            skillId: req.skillId,
            provenance: u.provenance,
            userLevel: u.proficiencyLevel,
            targetLevel: req.targetLevel,
          });
        } else if (req.importance === 'mandatory') {
          missingMandatory.push({
            skillId: req.skillId,
            priorityRank: missingMandatory.length + 1,
            recommendedResources: [
              {
                label: `${req.canonicalName} Docs`,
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
      return {
        compatibilityPercent: Number(((matchedSkills.length / total) * 100).toFixed(1)),
        matchedSkills,
        missingMandatory,
        missingOptional,
        recommendedProjects: [
          {
            title: 'Production REST API Capstone',
            description: 'Build containerized APIs with automated tests.',
            targetSkills: ['Docker'],
          },
        ],
      };
    },
    matchJobs: async ({ candidateJobs = [] }) => ({
      matches: candidateJobs.map((j, idx) => ({
        jobId: j.jobId,
        compatibilityScore: Math.max(30, 88 - idx * 6),
        matchedSkills: (j.requiredSkills || []).slice(0, 2),
        missingSkills: (j.requiredSkills || []).slice(2),
      })),
    }),
    generateInterview: async ({ role, type, count = 4 }) => ({
      questions: Array.from({ length: count }).map((_, i) => ({
        orderIndex: i + 1,
        prompt: `E2E Interview Q${i + 1}: Explain ${role} system design trade-offs (${type}).`,
        rubricFocus: 'Clarity and architecture',
      })),
      companyPracticeNotice:
        type === 'company_practice' ? 'Practice Simulation — Not Official Company Questions' : null,
      tokenUsage: {
        provider: 'none',
        model: 'deterministic',
        prompt_tokens: 0,
        completion_tokens: 0,
      },
    }),
    evaluateInterview: async () => ({
      rubricScores: {
        technicalCorrectness: 8.5,
        relevance: 8.5,
        completeness: 8.0,
        clarity: 8.5,
        problemSolving: 8.0,
        communication: 8.5,
      },
      questionScore: 83,
      feedback: 'Structured answer explaining indexes and validation trade-offs.',
      suggestedAnswer: 'Quantify p95 latency impact and include automated test verification.',
      followUpQuestion: 'How would you handle 10x traffic growth?',
      tokenUsage: {
        provider: 'none',
        model: 'deterministic',
        prompt_tokens: 0,
        completion_tokens: 0,
      },
    }),
    evaluateAssessment: async ({ questionsWithKeys = [], userAnswers = [] }) => {
      const ansMap = new Map(userAnswers.map((a) => [a.questionId, a.selectedOptionIndex]));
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
      const totalQuestions = questionsWithKeys.length || 1;
      const scorePercent = Number(((correctCount / totalQuestions) * 100).toFixed(1));
      return {
        scorePercent,
        correctCount,
        totalQuestions,
        gradedAnswers,
        weakTopics:
          scorePercent < 60 ? [{ topic: 'Core Concepts', accuracyPercent: scorePercent }] : [],
      };
    },
    generateRoadmap: async ({ targetRole, durationDays }) => ({
      durationDays,
      milestones: [
        {
          weekNumber: 1,
          title: `Week 1: ${targetRole} Core`,
          focusSkills: ['Docker', 'Node.js'],
          projectBrief: 'Build and containerize a REST API module.',
          resources: [
            {
              title: 'Docker Documentation',
              provider: 'docs.docker.com',
              searchQueryOrVerifiedUrl: 'https://docs.docker.com/get-started/',
            },
          ],
        },
      ],
      dailyTasks: [
        {
          weekNumber: 1,
          dayNumber: 1,
          taskTitle: 'Review Docker multi-stage builds',
          taskType: 'study',
        },
        { weekNumber: 1, dayNumber: 2, taskTitle: 'Write integration tests', taskType: 'practice' },
      ],
      tokenUsage: {
        provider: 'none',
        model: 'deterministic',
        prompt_tokens: 0,
        completion_tokens: 0,
      },
    }),
    respondChat: async ({ consentedContext }) => ({
      reply: consentedContext?.targetRole
        ? `Prioritize top mandatory gaps for ${consentedContext.targetRole}.`
        : 'Focus on structured practice and measurable bullet achievements.',
      contextModulesUsed: consentedContext?.targetRole ? ['career_profile'] : [],
      tokenUsage: {
        provider: 'none',
        model: 'deterministic',
        prompt_tokens: 0,
        completion_tokens: 0,
      },
    }),
  };

  const app = createApp(config, {
    skipRateLimits: true,
    emailClient,
    storageClient,
    pythonClient,
    mountRoutes: (expressApp) => {
      expressApp.get('/_e2e/token', (req, res) => {
        const email = String(req.query.email || '').toLowerCase();
        return res.json({ token: verificationTokens.get(email) || null });
      });
      expressApp.post('/_e2e/promote-admin', async (req, res) => {
        const email = String(req.body?.email || '').toLowerCase();
        await User.updateOne({ email }, { $set: { role: 'admin' } });
        return res.json({ promoted: true });
      });
    },
  });

  const server = app.listen(port, '127.0.0.1', () => {
    process.stdout.write(`E2E_BACKEND_READY http://127.0.0.1:${port}\n`);
  });

  const shutdown = async () => {
    server.close();
    await mongoose.disconnect();
    await mongoServer.stop();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  process.stderr.write(`${err?.stack || err}\n`);
  process.exit(1);
});
