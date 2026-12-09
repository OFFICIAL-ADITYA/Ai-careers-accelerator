import { assertOwnership } from '../../middleware/ownership.middleware.js';
import {
  AiUsageLog,
  CareerRole,
  Interview,
  InterviewQuestion,
  Notification,
  Resume,
} from '../../models/index.js';
import { AppError, Errors } from '../../utils/AppError.js';
import { recalculateCareerReadiness } from '../readiness/readiness.service.js';

export function createInterviewsService({ pythonClient, config }) {
  const dailyQuotaLimit = config?.AI_DAILY_USER_QUOTA || 25;

  async function enforceDailyAiQuota(userId) {
    const startOfUtcDay = new Date();
    startOfUtcDay.setUTCHours(0, 0, 0, 0);

    const [llmLogsToday, interviewCallsToday] = await Promise.all([
      AiUsageLog.countDocuments({
        userId,
        createdAt: { $gte: startOfUtcDay },
      }),
      Interview.countDocuments({
        userId,
        createdAt: { $gte: startOfUtcDay },
      }),
    ]);

    const answeredToday = await InterviewQuestion.countDocuments({
      userId,
      answeredAt: { $gte: startOfUtcDay },
    });

    const totalAiActions = Math.max(llmLogsToday, interviewCallsToday + answeredToday);
    if (totalAiActions >= dailyQuotaLimit) {
      throw new AppError(
        429,
        'AI_QUOTA_EXCEEDED',
        `Daily AI quota (${dailyQuotaLimit}) exceeded. Please try again tomorrow.`
      );
    }
  }

  return {
    async createSession(userId, payload, { requestId } = {}) {
      await enforceDailyAiQuota(userId);

      let resolvedRoleTitle = payload.targetRoleTitle;
      if (payload.targetRoleId) {
        const roleDoc = await CareerRole.findById(payload.targetRoleId).lean();
        if (roleDoc) {
          resolvedRoleTitle = roleDoc.title;
        }
      }

      let resumeSummary = null;
      if (payload.resumeId) {
        const resume = await Resume.findById(payload.resumeId).lean();
        assertOwnership(resume, userId, { resourceName: 'Resume' });
        const sections = resume.extractedData?.parsedSections || {};
        resumeSummary = [sections.summary, sections.skills, sections.experience, sections.projects]
          .filter(Boolean)
          .join('\n')
          .slice(0, 3500);
      }

      const pyResult = await pythonClient.generateInterview(
        {
          role: resolvedRoleTitle,
          type: payload.interviewType,
          difficulty: payload.difficulty,
          experienceLevel: payload.experienceLevel,
          count: payload.questionCount,
          resumeSummary,
          jdText: payload.jdText || null,
          companyName: payload.companyName || null,
        },
        { requestId }
      );

      const companyNotice =
        payload.interviewType === 'company_practice'
          ? pyResult.companyPracticeNotice || 'Practice Simulation — Not Official Company Questions'
          : null;

      const interview = await Interview.create({
        userId,
        targetRoleId: payload.targetRoleId,
        targetRoleTitle: resolvedRoleTitle,
        interviewType: payload.interviewType,
        mode: 'text',
        difficulty: payload.difficulty,
        experienceLevel: payload.experienceLevel,
        questionCount: payload.questionCount,
        durationMinutes: payload.durationMinutes,
        companyPracticeLabel: companyNotice,
        status: 'in_progress',
      });

      const questionsToInsert = (pyResult.questions || []).map((q, idx) => ({
        interviewId: interview._id,
        userId,
        orderIndex: q.orderIndex || idx + 1,
        isFollowUp: false,
        questionText: q.prompt,
      }));

      const savedQuestions = await InterviewQuestion.insertMany(questionsToInsert);

      const usage = pyResult.tokenUsage;
      if (usage && (usage.provider === 'gemini' || usage.provider === 'openai')) {
        await AiUsageLog.create({
          userId,
          requestId: requestId || 'interview-gen',
          feature: 'interview_gen',
          provider: usage.provider,
          model: usage.model || 'unknown',
          promptVersion: 'v1.0',
          inputTokens: usage.prompt_tokens || 0,
          outputTokens: usage.completion_tokens || 0,
          latencyMs: usage.latency_ms || 0,
          status: 'success',
        });
      }

      return {
        interview: {
          id: interview._id.toString(),
          targetRoleTitle: interview.targetRoleTitle,
          interviewType: interview.interviewType,
          difficulty: interview.difficulty,
          experienceLevel: interview.experienceLevel,
          questionCount: interview.questionCount,
          durationMinutes: interview.durationMinutes,
          companyPracticeLabel: interview.companyPracticeLabel || null,
          status: interview.status,
          createdAt: interview.createdAt,
        },
        questions: savedQuestions.map((q) => ({
          id: q._id.toString(),
          orderIndex: q.orderIndex,
          isFollowUp: q.isFollowUp,
          questionText: q.questionText,
        })),
      };
    },

    async listSessions(userId) {
      const sessions = await Interview.find({ userId }).sort({ createdAt: -1 }).lean();
      return {
        interviews: sessions.map((s) => ({
          id: s._id.toString(),
          targetRoleTitle: s.targetRoleTitle,
          interviewType: s.interviewType,
          difficulty: s.difficulty,
          questionCount: s.questionCount,
          durationMinutes: s.durationMinutes,
          companyPracticeLabel: s.companyPracticeLabel || null,
          status: s.status,
          overallScore: s.overallScore ?? null,
          rubricAverages: s.rubricAverages ?? null,
          completedAt: s.completedAt ?? null,
          createdAt: s.createdAt,
        })),
      };
    },

    async getSessionDetail(userId, interviewId) {
      const interview = await Interview.findById(interviewId).lean();
      assertOwnership(interview, userId, { resourceName: 'Interview session' });

      const questions = await InterviewQuestion.find({ interviewId, userId })
        .sort({ orderIndex: 1 })
        .lean();

      return {
        interview: {
          id: interview._id.toString(),
          targetRoleTitle: interview.targetRoleTitle,
          interviewType: interview.interviewType,
          difficulty: interview.difficulty,
          experienceLevel: interview.experienceLevel,
          questionCount: interview.questionCount,
          durationMinutes: interview.durationMinutes,
          companyPracticeLabel: interview.companyPracticeLabel || null,
          status: interview.status,
          overallScore: interview.overallScore ?? null,
          rubricAverages: interview.rubricAverages ?? null,
          summaryFeedback: interview.summaryFeedback || null,
          completedAt: interview.completedAt || null,
          createdAt: interview.createdAt,
        },
        questions: questions.map((q) => ({
          id: q._id.toString(),
          orderIndex: q.orderIndex,
          isFollowUp: q.isFollowUp,
          questionText: q.questionText,
          userAnswerText: q.userAnswerText ?? null,
          rubricScores: q.rubricScores ?? null,
          questionScore: q.questionScore ?? null,
          feedback: q.feedback ?? null,
          suggestedAnswer: q.suggestedAnswer ?? null,
          answeredAt: q.answeredAt ?? null,
        })),
      };
    },

    async submitAnswer(userId, interviewId, { questionId, answerText }, { requestId } = {}) {
      const interview = await Interview.findById(interviewId).lean();
      assertOwnership(interview, userId, { resourceName: 'Interview session' });

      if (interview.status === 'paused') {
        throw new AppError(
          409,
          'INTERVIEW_PAUSED',
          'Resume the paused interview before submitting answers'
        );
      }
      if (interview.status !== 'in_progress') {
        throw new AppError(409, 'INTERVIEW_CLOSED', 'Interview session is already completed');
      }

      const questionDoc = await InterviewQuestion.findOne({
        _id: questionId,
        interviewId,
        userId,
      });
      if (!questionDoc) {
        throw Errors.notFound('Interview question not found');
      }

      await enforceDailyAiQuota(userId);

      const evaluation = await pythonClient.evaluateInterview(
        {
          question: questionDoc.questionText,
          answerText,
          role: interview.targetRoleTitle,
          difficulty: interview.difficulty,
          interviewType: interview.interviewType,
        },
        { requestId }
      );

      questionDoc.userAnswerText = answerText;
      questionDoc.rubricScores = evaluation.rubricScores;
      questionDoc.questionScore = evaluation.questionScore;
      questionDoc.feedback = evaluation.feedback;
      questionDoc.suggestedAnswer = evaluation.suggestedAnswer;
      questionDoc.answeredAt = new Date();
      await questionDoc.save();

      const usage = evaluation.tokenUsage;
      if (usage && (usage.provider === 'gemini' || usage.provider === 'openai')) {
        await AiUsageLog.create({
          userId,
          requestId: requestId || 'interview-eval',
          feature: 'interview_eval',
          provider: usage.provider,
          model: usage.model || 'unknown',
          promptVersion: 'v1.0',
          inputTokens: usage.prompt_tokens || 0,
          outputTokens: usage.completion_tokens || 0,
          latencyMs: usage.latency_ms || 0,
          status: 'success',
        });
      }

      let followUpQuestionDoc = null;
      if (evaluation.followUpQuestion && !questionDoc.isFollowUp) {
        const totalQuestions = await InterviewQuestion.countDocuments({ interviewId, userId });
        if (totalQuestions < 15) {
          const lastQ = await InterviewQuestion.findOne({ interviewId, userId })
            .sort({ orderIndex: -1 })
            .lean();
          followUpQuestionDoc = await InterviewQuestion.create({
            interviewId,
            userId,
            orderIndex: (lastQ?.orderIndex || totalQuestions) + 1,
            isFollowUp: true,
            parentQuestionId: questionDoc._id,
            questionText: evaluation.followUpQuestion,
          });
        }
      }

      return {
        evaluation: {
          questionId: questionDoc._id.toString(),
          rubricScores: questionDoc.rubricScores,
          questionScore: questionDoc.questionScore,
          feedback: questionDoc.feedback,
          suggestedAnswer: questionDoc.suggestedAnswer,
        },
        followUpQuestion: followUpQuestionDoc
          ? {
              id: followUpQuestionDoc._id.toString(),
              orderIndex: followUpQuestionDoc.orderIndex,
              isFollowUp: true,
              questionText: followUpQuestionDoc.questionText,
            }
          : null,
      };
    },

    async pauseSession(userId, interviewId) {
      const interview = await Interview.findById(interviewId);
      assertOwnership(interview, userId, { resourceName: 'Interview session' });
      if (interview.status === 'completed') {
        throw Errors.conflict('Cannot pause a completed interview');
      }
      interview.status = 'paused';
      interview.pausedAt = new Date();
      await interview.save();
      return { id: interview._id.toString(), status: interview.status };
    },

    async resumeSession(userId, interviewId) {
      const interview = await Interview.findById(interviewId);
      assertOwnership(interview, userId, { resourceName: 'Interview session' });
      if (interview.status === 'completed') {
        throw Errors.conflict('Cannot resume a completed interview');
      }
      interview.status = 'in_progress';
      interview.pausedAt = undefined;
      await interview.save();
      return { id: interview._id.toString(), status: interview.status };
    },

    async completeSession(userId, interviewId) {
      const interview = await Interview.findById(interviewId);
      assertOwnership(interview, userId, { resourceName: 'Interview session' });

      if (interview.status === 'completed') {
        return {
          interview: {
            id: interview._id.toString(),
            status: interview.status,
            overallScore: interview.overallScore,
            rubricAverages: interview.rubricAverages,
            summaryFeedback: interview.summaryFeedback,
          },
        };
      }

      const answered = await InterviewQuestion.find({
        interviewId,
        userId,
        questionScore: { $ne: null },
      }).lean();

      const count = answered.length;
      let overallScore = 0;
      const rubricAverages = {
        technicalCorrectness: 0,
        relevance: 0,
        completeness: 0,
        clarity: 0,
        problemSolving: 0,
        communication: 0,
      };

      if (count > 0) {
        overallScore = Math.round(
          answered.reduce((sum, q) => sum + (q.questionScore || 0), 0) / count
        );
        for (const dim of Object.keys(rubricAverages)) {
          const avg =
            answered.reduce((sum, q) => sum + Number(q.rubricScores?.[dim] || 0), 0) / count;
          rubricAverages[dim] = Math.round(avg * 10) / 10;
        }
      }

      interview.status = 'completed';
      interview.overallScore = overallScore;
      interview.rubricAverages = rubricAverages;
      interview.summaryFeedback =
        count > 0
          ? `Completed ${count} evaluated question(s) with an overall rubric score of ${overallScore}/100.`
          : 'Interview completed with no answered questions.';
      interview.completedAt = new Date();
      await interview.save();

      await recalculateCareerReadiness(userId, 'interview_complete');

      await Notification.create({
        userId,
        type: 'system',
        title: 'Mock interview summary ready',
        message: `Your ${interview.targetRoleTitle} practice session scored ${overallScore}/100.`,
        actionUrl: '/interviews',
      });

      return {
        interview: {
          id: interview._id.toString(),
          status: interview.status,
          overallScore: interview.overallScore,
          rubricAverages: interview.rubricAverages,
          summaryFeedback: interview.summaryFeedback,
          completedAt: interview.completedAt,
        },
      };
    },
  };
}
