import { assertOwnership } from '../../middleware/ownership.middleware.js';
import {
  AiUsageLog,
  AssessmentAttempt,
  CareerScore,
  Conversation,
  Message,
  ResumeAnalysis,
  SkillGap,
  UserProfile,
} from '../../models/index.js';
import { AppError } from '../../utils/AppError.js';

export function createChatService({ pythonClient, config }) {
  const dailyQuotaLimit = config?.AI_DAILY_USER_QUOTA || 25;

  async function enforceDailyAiQuota(userId) {
    const startOfUtcDay = new Date();
    startOfUtcDay.setUTCHours(0, 0, 0, 0);

    const [llmLogsToday, chatMsgsToday] = await Promise.all([
      AiUsageLog.countDocuments({ userId, createdAt: { $gte: startOfUtcDay } }),
      Message.countDocuments({
        userId,
        sender: 'user',
        createdAt: { $gte: startOfUtcDay },
      }),
    ]);

    if (Math.max(llmLogsToday, chatMsgsToday) >= dailyQuotaLimit) {
      throw new AppError(
        429,
        'AI_QUOTA_EXCEEDED',
        `Daily AI quota (${dailyQuotaLimit}) reached. Please try again tomorrow.`
      );
    }
  }

  /**
   * Builds non-PII career metrics context strictly when `aiPersonalizationConsent === true`.
   * Never includes email, fullName, phone, or raw resume text.
   */
  async function buildConsentedContext(userId) {
    const profile = await UserProfile.findOne({ userId })
      .populate('primaryTargetRoleId', 'title')
      .lean();

    if (!profile?.aiPersonalizationConsent) {
      return { consentEnabled: false, payload: {} };
    }

    const [latestScore, latestAts, skillGap, latestAttempt] = await Promise.all([
      CareerScore.findOne({ userId }).sort({ createdAt: -1 }).lean(),
      ResumeAnalysis.findOne({ userId, status: 'completed' }).sort({ createdAt: -1 }).lean(),
      profile.primaryTargetRoleId
        ? SkillGap.findOne({ userId, careerRoleId: profile.primaryTargetRoleId._id })
            .populate('missingMandatorySkills.skillId', 'canonicalName')
            .lean()
        : null,
      AssessmentAttempt.findOne({ userId, status: 'submitted' }).sort({ submittedAt: -1 }).lean(),
    ]);

    const payload = {
      ...(profile.primaryTargetRoleId?.title
        ? { targetRole: profile.primaryTargetRoleId.title }
        : {}),
      ...(latestScore
        ? {
            readinessScore: latestScore.readinessScore,
            readinessStatus: latestScore.readinessStatus,
          }
        : {}),
      ...(latestAts?.estimatedAtsScore != null
        ? { latestAtsScore: latestAts.estimatedAtsScore }
        : {}),
      ...(skillGap
        ? {
            skillCompatibility: skillGap.compatibilityPercent,
            missingMandatorySkills: (skillGap.missingMandatorySkills || [])
              .map((m) => m.skillId?.canonicalName)
              .filter(Boolean)
              .slice(0, 6),
          }
        : {}),
      ...(latestAttempt?.weakTopics?.length
        ? { weakTopics: latestAttempt.weakTopics.map((w) => w.topic).slice(0, 5) }
        : {}),
    };

    return { consentEnabled: true, payload };
  }

  return {
    async listConversations(userId) {
      const conversations = await Conversation.find({ userId, isArchived: false })
        .sort({ lastMessageAt: -1 })
        .lean();

      return {
        conversations: conversations.map((c) => ({
          id: c._id.toString(),
          title: c.title,
          lastMessageAt: c.lastMessageAt,
          createdAt: c.createdAt,
        })),
      };
    },

    async createConversation(userId, { title }) {
      const conv = await Conversation.create({
        userId,
        title: title || 'Career Coaching Thread',
        lastMessageAt: new Date(),
      });
      return {
        conversation: {
          id: conv._id.toString(),
          title: conv.title,
          lastMessageAt: conv.lastMessageAt,
          createdAt: conv.createdAt,
        },
      };
    },

    async listMessages(userId, conversationId, query = {}) {
      const conv = await Conversation.findById(conversationId).lean();
      assertOwnership(conv, userId, { resourceName: 'Conversation' });

      const filter = { conversationId, userId };
      if (query.before) {
        filter.createdAt = { $lt: new Date(query.before) };
      }

      const limit = Number(query.limit || 30);
      const docs = await Message.find(filter)
        .sort({ createdAt: -1 })
        .limit(limit + 1)
        .lean();

      const hasMore = docs.length > limit;
      const slice = hasMore ? docs.slice(0, limit) : docs;
      slice.reverse();

      const { consentEnabled } = await buildConsentedContext(userId);

      return {
        conversation: {
          id: conv._id.toString(),
          title: conv.title,
        },
        aiPersonalizationConsent: consentEnabled,
        messages: slice.map((m) => ({
          id: m._id.toString(),
          sender: m.sender,
          content: m.content,
          contextModulesUsed: m.contextModulesUsed || [],
          createdAt: m.createdAt,
        })),
        pagination: {
          hasMore,
          nextCursor: hasMore && slice.length > 0 ? slice[0].createdAt.toISOString() : null,
        },
      };
    },

    async sendMessage(userId, conversationId, { content }, { requestId } = {}) {
      const conv = await Conversation.findById(conversationId);
      assertOwnership(conv, userId, { resourceName: 'Conversation' });

      await enforceDailyAiQuota(userId);

      const recentDocs = await Message.find({ conversationId, userId })
        .sort({ createdAt: -1 })
        .limit(6)
        .lean();
      recentDocs.reverse();

      const { consentEnabled, payload: consentedContext } = await buildConsentedContext(userId);

      const userMessageDoc = await Message.create({
        conversationId,
        userId,
        sender: 'user',
        content,
      });

      const pyRes = await pythonClient.respondChat(
        {
          userMessage: content,
          history: recentDocs.map((m) => ({ sender: m.sender, content: m.content })),
          consentedContext,
        },
        { requestId }
      );

      const assistantDoc = await Message.create({
        conversationId,
        userId,
        sender: 'assistant',
        content: pyRes.reply,
        contextModulesUsed: pyRes.contextModulesUsed || [],
      });

      conv.lastMessageAt = new Date();
      if (conv.title === 'Career Coaching Thread' && recentDocs.length === 0) {
        conv.title = content.slice(0, 60) + (content.length > 60 ? '...' : '');
      }
      await conv.save();

      const usage = pyRes.tokenUsage;
      if (usage && (usage.provider === 'gemini' || usage.provider === 'openai')) {
        await AiUsageLog.create({
          userId,
          requestId: requestId || 'chat-respond',
          feature: 'chat',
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
        aiPersonalizationConsent: consentEnabled,
        userMessage: {
          id: userMessageDoc._id.toString(),
          sender: 'user',
          content: userMessageDoc.content,
          createdAt: userMessageDoc.createdAt,
        },
        assistantMessage: {
          id: assistantDoc._id.toString(),
          sender: 'assistant',
          content: assistantDoc.content,
          contextModulesUsed: assistantDoc.contextModulesUsed || [],
          createdAt: assistantDoc.createdAt,
        },
      };
    },
  };
}
