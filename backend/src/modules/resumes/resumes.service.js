import crypto from 'node:crypto';
import path from 'node:path';
import { assertOwnership } from '../../middleware/ownership.middleware.js';
import {
  AiUsageLog,
  CareerRole,
  Notification,
  Resume,
  ResumeAnalysis,
  Skill,
  UserSkill,
} from '../../models/index.js';
import { Errors } from '../../utils/AppError.js';
import { recalculateCareerReadiness } from '../readiness/readiness.service.js';

const ATS_DISCLAIMER =
  'Estimated ATS compatibility score for preparation only; employer systems vary.';
const STALE_JOB_TIMEOUT_MS = 120 * 1000;
const DEFAULT_MAX_CONCURRENCY = 3;

function sanitizeFileName(name) {
  const base = path.basename(name || 'resume.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
  return base.slice(0, 120) || 'resume.pdf';
}

export function createResumesService({
  storageClient,
  pythonClient,
  logger,
  maxConcurrency = DEFAULT_MAX_CONCURRENCY,
  staleTimeoutMs = STALE_JOB_TIMEOUT_MS,
}) {
  let activeCount = 0;
  const waitQueue = [];
  const activePromises = new Set();
  const idempotencyCache = new Map();

  async function acquireSlot() {
    if (activeCount < maxConcurrency) {
      activeCount += 1;
      return;
    }
    await new Promise((resolve) => waitQueue.push(resolve));
    activeCount += 1;
  }

  function releaseSlot() {
    activeCount = Math.max(0, activeCount - 1);
    const next = waitQueue.shift();
    if (next) {
      next();
    }
  }

  async function reapStaleAnalyses(userId) {
    const cutoff = new Date(Date.now() - staleTimeoutMs);
    await ResumeAnalysis.updateMany(
      {
        ...(userId ? { userId } : {}),
        status: 'processing',
        $or: [{ startedAt: { $lte: cutoff } }, { createdAt: { $lte: cutoff } }],
      },
      {
        $set: {
          status: 'failed',
          lastErrorCode: 'STALE_JOB_TIMEOUT',
          errorMessage: 'Resume analysis timed out after 120s. Please retry analysis.',
        },
      }
    );
  }

  async function syncExtractedSkills({ userId, resumeId, extractedSkills, canonicalSkillsDocs }) {
    if (!Array.isArray(extractedSkills) || extractedSkills.length === 0) {
      return;
    }

    const bySlug = new Map(canonicalSkillsDocs.map((s) => [s.slug, s]));
    const matchedSkillDocs = extractedSkills.map((item) => bySlug.get(item.slug)).filter(Boolean);

    if (matchedSkillDocs.length === 0) {
      return;
    }

    const skillIds = matchedSkillDocs.map((s) => s._id);
    const existingRecords = await UserSkill.find({ userId, skillId: { $in: skillIds } }).lean();
    const existingMap = new Map(existingRecords.map((rec) => [rec.skillId.toString(), rec]));

    const ops = [];
    for (const skillDoc of matchedSkillDocs) {
      const key = skillDoc._id.toString();
      const existing = existingMap.get(key);
      if (existing?.provenance === 'assessment_verified') {
        // AC-011: Never downgrade an assessment-verified skill upon resume upload
        continue;
      }

      if (!existing) {
        ops.push({
          insertOne: {
            document: {
              userId,
              skillId: skillDoc._id,
              provenance: 'resume_extracted',
              proficiencyLevel: 2,
              sourceResumeId: resumeId,
            },
          },
        });
      } else {
        ops.push({
          updateOne: {
            filter: { _id: existing._id },
            update: {
              $set: {
                provenance: 'resume_extracted',
                sourceResumeId: resumeId,
              },
            },
          },
        });
      }
    }

    if (ops.length > 0) {
      await UserSkill.bulkWrite(ops, { ordered: false });
    }
  }

  async function executeAnalysisJob({
    userId,
    resumeId,
    analysisId,
    fileBuffer,
    mimeType,
    jobDescriptionText,
    targetRoleId,
    requestId,
  }) {
    await acquireSlot();
    try {
      const parsedResume = await pythonClient.parseResume(
        {
          fileBase64: fileBuffer.toString('base64'),
          mimeType,
        },
        { requestId }
      );

      const sectionsDetected = parsedResume?.sections?.detectedHeaders || [];
      await Resume.updateOne(
        { _id: resumeId },
        {
          $set: {
            extractedData: {
              contactPresent: Boolean(
                parsedResume?.contactFlags?.hasEmail || parsedResume?.contactFlags?.hasPhone
              ),
              sectionsDetected,
              wordCount: parsedResume?.layoutMetrics?.wordCount ?? 0,
              pageCount: parsedResume?.layoutMetrics?.pageCount ?? 1,
              parsedSections: parsedResume?.sections ?? {},
            },
          },
        }
      );

      const canonicalSkillsDocs = await Skill.find({}).lean();
      let targetRoleTitle;
      let targetRoleSkills = [];
      if (targetRoleId) {
        const roleDoc = await CareerRole.findById(targetRoleId)
          .populate('requiredSkills.skillId', 'canonicalName')
          .lean();
        if (roleDoc) {
          targetRoleTitle = roleDoc.title;
          targetRoleSkills = (roleDoc.requiredSkills || [])
            .map((req) => req.skillId?.canonicalName)
            .filter(Boolean);
        }
      }

      const analysisResult = await pythonClient.analyzeResume(
        {
          parsedResume,
          jobDescription: jobDescriptionText || null,
          targetRoleTitle: targetRoleTitle || null,
          targetRoleSkills,
          canonicalSkills: canonicalSkillsDocs.map((s) => ({
            canonicalName: s.canonicalName,
            slug: s.slug,
            aliases: s.aliases || [],
            category: s.category,
          })),
        },
        { requestId }
      );

      await ResumeAnalysis.updateOne(
        { _id: analysisId },
        {
          $set: {
            status: 'completed',
            analysisMode: analysisResult.analysisMode,
            estimatedAtsScore: analysisResult.estimatedAtsScore,
            scoreBreakdown: analysisResult.scoreBreakdown,
            matchedKeywords: analysisResult.matchedKeywords || [],
            missingKeywords: analysisResult.missingKeywords || [],
            formattingIssues: analysisResult.formattingIssues || [],
            bulletSuggestions: analysisResult.bulletSuggestions || [],
            completedAt: new Date(),
          },
        }
      );

      await syncExtractedSkills({
        userId,
        resumeId,
        extractedSkills: analysisResult.extractedSkills || [],
        canonicalSkillsDocs,
      });

      const usage = analysisResult.tokenUsage;
      if (usage && (usage.provider === 'gemini' || usage.provider === 'openai')) {
        await AiUsageLog.create({
          userId,
          requestId: requestId || 'async-resume-job',
          feature: 'resume_suggestions',
          provider: usage.provider,
          model: usage.model || 'unknown',
          promptVersion: 'v1.0',
          inputTokens: usage.prompt_tokens || 0,
          outputTokens: usage.completion_tokens || 0,
          latencyMs: usage.latency_ms || 0,
          status: 'success',
        });
      }

      await recalculateCareerReadiness(userId, 'resume_analysis');

      await Notification.create({
        userId,
        type: 'analysis_ready',
        title: 'Resume ATS analysis ready',
        message: `Your resume scored an estimated ${analysisResult.estimatedAtsScore}/100.`,
        actionUrl: '/resumes',
      });
    } catch (error) {
      logger?.error(
        { err: error, resumeId: resumeId.toString(), analysisId: analysisId.toString() },
        'Async resume analysis job failed'
      );
      await ResumeAnalysis.updateOne(
        { _id: analysisId },
        {
          $set: {
            status: 'failed',
            lastErrorCode: error?.code || 'AI_PROVIDER_UNAVAILABLE',
            errorMessage: error?.message || 'Resume analysis failed. Please try again.',
          },
        }
      );
    } finally {
      releaseSlot();
    }
  }

  function dispatchBackgroundAnalysis(jobParams) {
    const jobPromise = executeAnalysisJob(jobParams).finally(() => {
      activePromises.delete(jobPromise);
    });
    activePromises.add(jobPromise);
  }

  return {
    async waitForPendingJobs() {
      while (activePromises.size > 0) {
        await Promise.allSettled([...activePromises]);
      }
    },

    async uploadResume({ userId, file, body, idempotencyKey, requestId }) {
      const normalizedKey = idempotencyKey ? `${userId}:${idempotencyKey}` : null;
      if (normalizedKey && idempotencyCache.has(normalizedKey)) {
        const cached = idempotencyCache.get(normalizedKey);
        const existingAnalysis = await ResumeAnalysis.findById(cached.analysisId).lean();
        if (existingAnalysis) {
          return {
            resumeId: cached.resumeId,
            analysisId: cached.analysisId,
            status: existingAnalysis.status,
            versionNumber: cached.versionNumber,
          };
        }
      }

      if (body.targetRoleId) {
        const roleExists = await CareerRole.exists({ _id: body.targetRoleId, isActive: true });
        if (!roleExists) {
          throw Errors.validation('Invalid targetRoleId');
        }
      }

      const fileSha256 = crypto.createHash('sha256').update(file.buffer).digest('hex');
      const latestResume = await Resume.findOne({ userId })
        .sort({ versionNumber: -1, createdAt: -1 })
        .lean();
      const versionNumber = latestResume ? latestResume.versionNumber + 1 : 1;

      const safeFileName = sanitizeFileName(file.originalname);
      const storageKey = `resumes/${userId.toString()}/${crypto.randomUUID()}-${safeFileName}`;

      await storageClient.uploadPrivateFile({
        key: storageKey,
        body: file.buffer,
        contentType: file.mimetype,
        metadata: { userId: userId.toString(), sha256: fileSha256 },
      });

      await Resume.updateMany({ userId, isPrimary: true }, { $set: { isPrimary: false } });

      const title =
        body.title ||
        path.basename(safeFileName, path.extname(safeFileName)) ||
        `Resume v${versionNumber}`;

      const resume = await Resume.create({
        userId,
        title,
        versionNumber,
        parentResumeId: latestResume?._id,
        originalFileName: safeFileName,
        mimeType: file.mimetype,
        fileSizeBytes: file.size,
        storageKey,
        fileSha256,
        isPrimary: true,
      });

      const analysisMode =
        body.jobDescriptionText && body.jobDescriptionText.trim().length >= 20
          ? 'job_specific'
          : 'general_quality';

      const analysis = await ResumeAnalysis.create({
        userId,
        resumeId: resume._id,
        analysisMode,
        targetRoleId: body.targetRoleId,
        jobDescriptionText: body.jobDescriptionText,
        status: 'processing',
        startedAt: new Date(),
        attemptCount: 1,
      });

      const result = {
        resumeId: resume._id.toString(),
        analysisId: analysis._id.toString(),
        status: 'processing',
        versionNumber,
      };

      if (normalizedKey) {
        idempotencyCache.set(normalizedKey, result);
      }

      dispatchBackgroundAnalysis({
        userId,
        resumeId: resume._id,
        analysisId: analysis._id,
        fileBuffer: file.buffer,
        mimeType: file.mimetype,
        jobDescriptionText: body.jobDescriptionText,
        targetRoleId: body.targetRoleId,
        requestId,
      });

      return result;
    },

    async listResumes(userId) {
      await reapStaleAnalyses(userId);
      const resumes = await Resume.find({ userId })
        .sort({ versionNumber: -1, createdAt: -1 })
        .lean();
      if (resumes.length === 0) {
        return { resumes: [] };
      }

      const resumeIds = resumes.map((r) => r._id);
      const analyses = await ResumeAnalysis.find({ userId, resumeId: { $in: resumeIds } })
        .sort({ createdAt: -1 })
        .lean();

      const latestByResumeId = new Map();
      for (const a of analyses) {
        const key = a.resumeId.toString();
        if (!latestByResumeId.has(key)) {
          latestByResumeId.set(key, a);
        }
      }

      return {
        resumes: resumes.map((r) => {
          const latest = latestByResumeId.get(r._id.toString());
          return {
            id: r._id.toString(),
            title: r.title,
            versionNumber: r.versionNumber,
            originalFileName: r.originalFileName,
            mimeType: r.mimeType,
            fileSizeBytes: r.fileSizeBytes,
            isPrimary: r.isPrimary,
            extractedData: r.extractedData || null,
            createdAt: r.createdAt,
            latestAnalysis: latest
              ? {
                  analysisId: latest._id.toString(),
                  status: latest.status,
                  analysisMode: latest.analysisMode,
                  estimatedAtsScore: latest.estimatedAtsScore ?? null,
                  completedAt: latest.completedAt ?? null,
                }
              : null,
          };
        }),
      };
    },

    async getResumeDetail(userId, resumeId) {
      const resume = await Resume.findById(resumeId).lean();
      assertOwnership(resume, userId, { resourceName: 'Resume' });
      const downloadUrl = await storageClient.getSignedDownloadUrl(resume.storageKey);
      return {
        resume: {
          id: resume._id.toString(),
          title: resume.title,
          versionNumber: resume.versionNumber,
          originalFileName: resume.originalFileName,
          mimeType: resume.mimeType,
          fileSizeBytes: resume.fileSizeBytes,
          isPrimary: resume.isPrimary,
          extractedData: resume.extractedData || null,
          createdAt: resume.createdAt,
          downloadUrl,
        },
      };
    },

    async reanalyzeResume({ userId, resumeId, body, requestId }) {
      const resume = await Resume.findById(resumeId).lean();
      assertOwnership(resume, userId, { resourceName: 'Resume' });

      if (body.targetRoleId) {
        const roleExists = await CareerRole.exists({ _id: body.targetRoleId, isActive: true });
        if (!roleExists) {
          throw Errors.validation('Invalid targetRoleId');
        }
      }

      const fileBuffer = await storageClient.getPrivateFileBuffer(resume.storageKey);
      const analysisMode =
        body.jobDescriptionText && body.jobDescriptionText.trim().length >= 20
          ? 'job_specific'
          : 'general_quality';

      const analysis = await ResumeAnalysis.create({
        userId,
        resumeId: resume._id,
        analysisMode,
        targetRoleId: body.targetRoleId,
        jobDescriptionText: body.jobDescriptionText,
        status: 'processing',
        startedAt: new Date(),
        attemptCount: 1,
      });

      dispatchBackgroundAnalysis({
        userId,
        resumeId: resume._id,
        analysisId: analysis._id,
        fileBuffer,
        mimeType: resume.mimeType,
        jobDescriptionText: body.jobDescriptionText,
        targetRoleId: body.targetRoleId,
        requestId,
      });

      return {
        resumeId: resume._id.toString(),
        analysisId: analysis._id.toString(),
        status: 'processing',
      };
    },

    async getLatestAnalysis(userId, resumeId) {
      const resume = await Resume.findById(resumeId).lean();
      assertOwnership(resume, userId, { resourceName: 'Resume' });
      await reapStaleAnalyses(userId);

      const analysis = await ResumeAnalysis.findOne({ userId, resumeId })
        .sort({ createdAt: -1 })
        .lean();

      if (!analysis) {
        throw Errors.notFound('Resume analysis not found');
      }

      return {
        analysisId: analysis._id.toString(),
        resumeId: resume._id.toString(),
        status: analysis.status,
        analysisMode: analysis.analysisMode,
        disclaimer: ATS_DISCLAIMER,
        estimatedAtsScore: analysis.estimatedAtsScore ?? null,
        scoreBreakdown: analysis.scoreBreakdown ?? null,
        matchedKeywords: analysis.matchedKeywords || [],
        missingKeywords: analysis.missingKeywords || [],
        formattingIssues: analysis.formattingIssues || [],
        bulletSuggestions: analysis.bulletSuggestions || [],
        errorMessage: analysis.errorMessage || null,
        completedAt: analysis.completedAt || null,
        createdAt: analysis.createdAt,
      };
    },

    async compareResumes(userId, { baseId, targetId }) {
      const [baseResume, targetResume] = await Promise.all([
        Resume.findById(baseId).lean(),
        Resume.findById(targetId).lean(),
      ]);

      assertOwnership(baseResume, userId, { resourceName: 'Base resume' });
      assertOwnership(targetResume, userId, { resourceName: 'Target resume' });

      const [baseAnalysis, targetAnalysis] = await Promise.all([
        ResumeAnalysis.findOne({ userId, resumeId: baseId, status: 'completed' })
          .sort({ createdAt: -1 })
          .lean(),
        ResumeAnalysis.findOne({ userId, resumeId: targetId, status: 'completed' })
          .sort({ createdAt: -1 })
          .lean(),
      ]);

      if (!baseAnalysis || !targetAnalysis) {
        throw Errors.validation(
          'Both resume versions must have completed analyses before comparison'
        );
      }

      const dimensions = [
        'keywordRelevance',
        'skillsCompatibility',
        'formattingParseability',
        'experienceRelevance',
        'sectionCompleteness',
      ];
      const dimensionDeltas = {};
      for (const dim of dimensions) {
        const baseVal = baseAnalysis.scoreBreakdown?.[dim]?.score ?? 0;
        const targetVal = targetAnalysis.scoreBreakdown?.[dim]?.score ?? 0;
        dimensionDeltas[dim] = {
          baseScore: baseVal,
          targetScore: targetVal,
          delta: targetVal - baseVal,
        };
      }

      const baseMatchedSet = new Set(baseAnalysis.matchedKeywords || []);
      const targetMatched = targetAnalysis.matchedKeywords || [];
      const newlyMatchedKeywords = targetMatched.filter((kw) => !baseMatchedSet.has(kw));

      return {
        base: {
          resumeId: baseResume._id.toString(),
          title: baseResume.title,
          versionNumber: baseResume.versionNumber,
          estimatedAtsScore: baseAnalysis.estimatedAtsScore,
          analysisMode: baseAnalysis.analysisMode,
        },
        target: {
          resumeId: targetResume._id.toString(),
          title: targetResume.title,
          versionNumber: targetResume.versionNumber,
          estimatedAtsScore: targetAnalysis.estimatedAtsScore,
          analysisMode: targetAnalysis.analysisMode,
        },
        overallDelta:
          (targetAnalysis.estimatedAtsScore ?? 0) - (baseAnalysis.estimatedAtsScore ?? 0),
        dimensionDeltas,
        newlyMatchedKeywords,
        remainingMissingKeywords: targetAnalysis.missingKeywords || [],
      };
    },

    async deleteResume(userId, resumeId) {
      const resume = await Resume.findById(resumeId).lean();
      assertOwnership(resume, userId, { resourceName: 'Resume' });

      await storageClient.deletePrivateFile(resume.storageKey);
      await ResumeAnalysis.deleteMany({ userId, resumeId });
      await Resume.deleteOne({ _id: resumeId, userId });

      if (resume.isPrimary) {
        const nextPrimary = await Resume.findOne({ userId }).sort({
          versionNumber: -1,
          createdAt: -1,
        });
        if (nextPrimary) {
          nextPrimary.isPrimary = true;
          await nextPrimary.save();
        }
      }

      return { deletedResumeId: resumeId };
    },
  };
}
