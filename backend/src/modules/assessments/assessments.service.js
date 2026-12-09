import { assertOwnership } from '../../middleware/ownership.middleware.js';
import { Assessment, AssessmentAttempt, UserSkill } from '../../models/index.js';
import { Errors } from '../../utils/AppError.js';
import { recalculateCareerReadiness } from '../readiness/readiness.service.js';

const EXPIRY_GRACE_MS = 30 * 1000;

function sanitizeQuestionForRunner(q) {
  return {
    questionId: q.questionId,
    prompt: q.prompt,
    topic: q.topic,
    difficultyTier: q.difficultyTier,
    options: [...(q.options || [])],
  };
}

export function createAssessmentsService({ pythonClient }) {
  return {
    async listPublished(query = {}) {
      const filter = { isPublished: true };
      if (query.category) {
        filter.category = query.category;
      }
      if (query.difficulty) {
        filter.difficulty = query.difficulty;
      }
      if (query.roleId) {
        filter.careerRoleId = query.roleId;
      }

      const docs = await Assessment.find(filter)
        .select('-questions.correctOptionIndex -questions.explanation')
        .populate('careerRoleId', 'title slug')
        .populate('skillIds', 'canonicalName slug')
        .sort({ createdAt: -1 })
        .lean();

      return {
        assessments: docs.map((a) => ({
          id: a._id.toString(),
          title: a.title,
          category: a.category,
          difficulty: a.difficulty,
          durationMinutes: a.durationMinutes,
          isAdaptive: Boolean(a.isAdaptive),
          questionCount: (a.questions || []).length,
          careerRole: a.careerRoleId
            ? { id: a.careerRoleId._id.toString(), title: a.careerRoleId.title }
            : null,
          skills: (a.skillIds || []).map((s) => ({
            id: s._id.toString(),
            canonicalName: s.canonicalName,
            slug: s.slug,
          })),
        })),
      };
    },

    async startAttempt(userId, assessmentId) {
      const assessment = await Assessment.findOne({ _id: assessmentId, isPublished: true }).lean();
      if (!assessment) {
        throw Errors.notFound('Published assessment not found');
      }

      const rawQuestions = [...(assessment.questions || [])];
      if (rawQuestions.length === 0) {
        throw Errors.validation('Assessment has no published questions');
      }

      const startedAt = new Date();
      const expiresAt = new Date(startedAt.getTime() + assessment.durationMinutes * 60 * 1000);

      const snapshots = rawQuestions.map((q) => ({
        questionId: q.questionId,
        prompt: q.prompt,
        topic: q.topic,
        options: [...q.options],
        correctOptionIndex: q.correctOptionIndex,
        explanation: q.explanation,
      }));

      const attempt = await AssessmentAttempt.create({
        userId,
        assessmentId: assessment._id,
        assessmentVersion: assessment.assessmentVersion || 1,
        servedQuestionIds: snapshots.map((q) => q.questionId),
        questionSnapshots: snapshots,
        status: 'in_progress',
        startedAt,
        expiresAt,
      });

      return {
        attemptId: attempt._id.toString(),
        assessmentId: assessment._id.toString(),
        title: assessment.title,
        category: assessment.category,
        difficulty: assessment.difficulty,
        durationMinutes: assessment.durationMinutes,
        isAdaptive: Boolean(assessment.isAdaptive),
        startedAt: attempt.startedAt,
        expiresAt: attempt.expiresAt,
        questions: rawQuestions.map(sanitizeQuestionForRunner),
      };
    },

    async submitAttempt(userId, attemptId, { answers }, { requestId } = {}) {
      const attempt = await AssessmentAttempt.findById(attemptId);
      assertOwnership(attempt, userId, { resourceName: 'Assessment attempt' });

      if (attempt.status === 'submitted') {
        throw Errors.conflict('Assessment attempt has already been submitted', 'ALREADY_SUBMITTED');
      }
      if (attempt.status === 'expired') {
        throw Errors.conflict('Assessment attempt window has expired', 'ATTEMPT_EXPIRED');
      }

      if (Date.now() > attempt.expiresAt.getTime() + EXPIRY_GRACE_MS) {
        attempt.status = 'expired';
        await attempt.save();
        throw Errors.conflict('Assessment time limit exceeded; attempt expired', 'ATTEMPT_EXPIRED');
      }

      const snapshots = attempt.questionSnapshots || [];
      const evalResult = await pythonClient.evaluateAssessment(
        {
          questionsWithKeys: snapshots.map((q) => ({
            questionId: q.questionId,
            topic: q.topic,
            correctOptionIndex: q.correctOptionIndex,
            explanation: q.explanation || '',
          })),
          userAnswers: answers || [],
        },
        { requestId }
      );

      attempt.answers = (evalResult.gradedAnswers || []).map((g) => ({
        questionId: g.questionId,
        selectedOptionIndex: g.selectedOptionIndex,
        isCorrect: g.isCorrect,
      }));
      attempt.scorePercent = evalResult.scorePercent;
      attempt.weakTopics = (evalResult.weakTopics || []).map((w) => ({
        topic: w.topic,
        accuracyPercent: w.accuracyPercent,
      }));
      attempt.status = 'submitted';
      attempt.submittedAt = new Date();
      await attempt.save();

      let upgradedSkillsCount = 0;
      const assessmentDoc = await Assessment.findById(attempt.assessmentId).lean();
      const linkedSkillIds = assessmentDoc?.skillIds || [];

      if (evalResult.scorePercent >= 60 && linkedSkillIds.length > 0) {
        const verifiedLevel =
          evalResult.scorePercent >= 85 ? 5 : evalResult.scorePercent >= 70 ? 4 : 3;
        const now = new Date();
        const existingSkills = await UserSkill.find({
          userId,
          skillId: { $in: linkedSkillIds },
        }).lean();
        const existingMap = new Map(existingSkills.map((s) => [s.skillId.toString(), s]));

        const ops = linkedSkillIds.map((skillObjectId) => {
          const prev = existingMap.get(skillObjectId.toString());
          const nextLevel = Math.max(prev?.proficiencyLevel || 0, verifiedLevel);
          const nextVerifiedScore = Math.max(prev?.verifiedScore || 0, evalResult.scorePercent);
          return {
            updateOne: {
              filter: { userId, skillId: skillObjectId },
              update: {
                $set: {
                  provenance: 'assessment_verified',
                  proficiencyLevel: nextLevel,
                  verifiedScore: nextVerifiedScore,
                  lastVerifiedAt: now,
                },
              },
              upsert: true,
            },
          };
        });

        await UserSkill.bulkWrite(ops, { ordered: false });
        upgradedSkillsCount = linkedSkillIds.length;
      }

      await recalculateCareerReadiness(userId, 'assessment_submit');

      return {
        attemptId: attempt._id.toString(),
        assessmentId: attempt.assessmentId.toString(),
        status: attempt.status,
        scorePercent: evalResult.scorePercent,
        correctCount: evalResult.correctCount,
        totalQuestions: evalResult.totalQuestions,
        weakTopics: evalResult.weakTopics || [],
        gradedAnswers: evalResult.gradedAnswers || [],
        upgradedSkillsCount,
        submittedAt: attempt.submittedAt,
      };
    },

    async getAttemptHistory(userId) {
      const attempts = await AssessmentAttempt.find({ userId })
        .select('-questionSnapshots.correctOptionIndex -questionSnapshots.explanation')
        .populate('assessmentId', 'title category difficulty')
        .sort({ createdAt: -1 })
        .lean();

      return {
        attempts: attempts.map((a) => ({
          attemptId: a._id.toString(),
          assessmentId: a.assessmentId?._id?.toString() || a.assessmentId?.toString(),
          assessmentTitle: a.assessmentId?.title || 'Assessment',
          category: a.assessmentId?.category || 'technical_mcq',
          difficulty: a.assessmentId?.difficulty || 'intermediate',
          status: a.status,
          scorePercent: a.scorePercent ?? null,
          weakTopics: a.weakTopics || [],
          startedAt: a.startedAt,
          submittedAt: a.submittedAt ?? null,
        })),
      };
    },

    async getAttemptDetail(userId, attemptId) {
      const attempt = await AssessmentAttempt.findById(attemptId)
        .populate('assessmentId', 'title category difficulty durationMinutes')
        .lean();
      assertOwnership(attempt, userId, { resourceName: 'Assessment attempt' });

      const answerMap = new Map((attempt.answers || []).map((a) => [a.questionId, a]));
      const showKeys = attempt.status === 'submitted';

      return {
        attemptId: attempt._id.toString(),
        assessmentId: attempt.assessmentId?._id?.toString() || attempt.assessmentId?.toString(),
        assessmentTitle: attempt.assessmentId?.title || 'Assessment',
        category: attempt.assessmentId?.category || 'technical_mcq',
        difficulty: attempt.assessmentId?.difficulty || 'intermediate',
        status: attempt.status,
        scorePercent: attempt.scorePercent ?? null,
        weakTopics: attempt.weakTopics || [],
        startedAt: attempt.startedAt,
        expiresAt: attempt.expiresAt,
        submittedAt: attempt.submittedAt ?? null,
        questions: (attempt.questionSnapshots || []).map((q) => {
          const recorded = answerMap.get(q.questionId);
          return {
            questionId: q.questionId,
            prompt: q.prompt,
            topic: q.topic,
            options: q.options || [],
            selectedOptionIndex: recorded?.selectedOptionIndex ?? null,
            ...(showKeys
              ? {
                  correctOptionIndex: q.correctOptionIndex,
                  isCorrect: Boolean(recorded?.isCorrect),
                  explanation: q.explanation,
                }
              : {}),
          };
        }),
      };
    },
  };
}
