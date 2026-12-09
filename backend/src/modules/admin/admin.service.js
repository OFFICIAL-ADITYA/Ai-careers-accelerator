import {
  AiUsageLog,
  Assessment,
  AuditLog,
  CareerRole,
  Interview,
  Job,
  Resume,
  Skill,
  User,
  UserFeedback,
} from '../../models/index.js';
import { Errors } from '../../utils/AppError.js';

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function validateAssessmentQuestions(questions) {
  for (let i = 0; i < questions.length; i += 1) {
    const q = questions[i];
    const uniqueOpts = new Set((q.options || []).map((o) => o.trim().toLowerCase()));
    if (uniqueOpts.size !== 4) {
      throw Errors.validation(`Question #${i + 1} must have 4 distinct options`);
    }
    if (!q.explanation || q.explanation.trim().length < 10) {
      throw Errors.validation(`Question #${i + 1} requires a clear explanation (>=10 chars)`);
    }
  }
}

export function createAdminService() {
  async function writeAudit({
    actorUserId,
    actorRole,
    action,
    targetType,
    targetId,
    reason,
    metadata,
    requestId,
  }) {
    await AuditLog.create({
      actorUserId,
      actorRole,
      action,
      targetType,
      targetId: targetId ? String(targetId) : undefined,
      reason,
      metadata,
      requestId,
    });
  }

  return {
    async getOverviewAnalytics() {
      const [
        totalUsers,
        totalResumes,
        totalInterviews,
        totalAssessments,
        activeJobs,
        openFeedback,
        aiByFeature,
        aiTotals,
      ] = await Promise.all([
        User.countDocuments({ accountStatus: { $ne: 'deleted' } }),
        Resume.countDocuments({}),
        Interview.countDocuments({}),
        Assessment.countDocuments({ isPublished: true }),
        Job.countDocuments({ status: 'active' }),
        UserFeedback.countDocuments({ status: { $in: ['open', 'in_review'] } }),
        AiUsageLog.aggregate([
          {
            $group: {
              _id: '$feature',
              calls: { $sum: 1 },
              inputTokens: { $sum: '$inputTokens' },
              outputTokens: { $sum: '$outputTokens' },
              errors: { $sum: { $cond: [{ $eq: ['$status', 'error'] }, 1, 0] } },
            },
          },
          { $sort: { calls: -1 } },
        ]),
        AiUsageLog.aggregate([
          {
            $group: {
              _id: null,
              totalCalls: { $sum: 1 },
              totalInputTokens: { $sum: '$inputTokens' },
              totalOutputTokens: { $sum: '$outputTokens' },
              totalErrors: { $sum: { $cond: [{ $eq: ['$status', 'error'] }, 1, 0] } },
            },
          },
        ]),
      ]);

      const totals = aiTotals[0] || {
        totalCalls: 0,
        totalInputTokens: 0,
        totalOutputTokens: 0,
        totalErrors: 0,
      };

      return {
        totals: {
          users: totalUsers,
          resumes: totalResumes,
          interviews: totalInterviews,
          publishedAssessments: totalAssessments,
          activeJobs,
          openFeedback,
        },
        aiUsage: {
          ...totals,
          errorRatePercent:
            totals.totalCalls > 0
              ? Number(((totals.totalErrors / totals.totalCalls) * 100).toFixed(2))
              : 0,
          byFeature: aiByFeature.map((row) => ({
            feature: row._id,
            calls: row.calls,
            totalTokens: (row.inputTokens || 0) + (row.outputTokens || 0),
            errors: row.errors,
          })),
        },
      };
    },

    async listUsers({ page = 1, limit = 20, search, role, status } = {}) {
      const filter = {};
      if (role) filter.role = role;
      if (status) filter.accountStatus = status;
      if (search && search.trim()) {
        const regex = new RegExp(escapeRegex(search.trim()), 'i');
        filter.$or = [{ fullName: regex }, { email: regex }];
      }

      const skip = (page - 1) * limit;
      const [docs, totalItems] = await Promise.all([
        User.find(filter)
          .select('-passwordHash -emailVerificationTokenHash -passwordResetTokenHash')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        User.countDocuments(filter),
      ]);

      return {
        users: docs.map((u) => ({
          id: u._id.toString(),
          fullName: u.fullName,
          email: u.email,
          role: u.role,
          accountStatus: u.accountStatus,
          isEmailVerified: u.isEmailVerified,
          lastLoginAt: u.lastLoginAt || null,
          createdAt: u.createdAt,
        })),
        pagination: {
          page,
          limit,
          totalItems,
          totalPages: Math.max(1, Math.ceil(totalItems / limit)),
        },
      };
    },

    async updateUser(actor, targetUserId, { role, accountStatus, reason }, requestId) {
      const userDoc = await User.findById(targetUserId);
      if (!userDoc) {
        throw Errors.notFound('User not found');
      }

      const before = { role: userDoc.role, accountStatus: userDoc.accountStatus };
      if (role) userDoc.role = role;
      if (accountStatus) userDoc.accountStatus = accountStatus;
      await userDoc.save();

      await writeAudit({
        actorUserId: actor.id,
        actorRole: actor.role,
        action: 'ADMIN_USER_UPDATE',
        targetType: 'User',
        targetId: targetUserId,
        reason,
        metadata: { before, after: { role: userDoc.role, accountStatus: userDoc.accountStatus } },
        requestId,
      });

      return {
        user: {
          id: userDoc._id.toString(),
          fullName: userDoc.fullName,
          email: userDoc.email,
          role: userDoc.role,
          accountStatus: userDoc.accountStatus,
        },
      };
    },

    async createJob(actor, payload, requestId) {
      const { reason, ...jobFields } = payload;
      const job = await Job.create({
        ...jobFields,
        sourceType: jobFields.isDemoData ? 'demo_dataset' : 'admin_curated',
        status: 'active',
      });

      await writeAudit({
        actorUserId: actor.id,
        actorRole: actor.role,
        action: 'ADMIN_JOB_CREATE',
        targetType: 'Job',
        targetId: job._id,
        reason,
        requestId,
      });

      return { job: { id: job._id.toString(), title: job.title, status: job.status } };
    },

    async updateJob(actor, jobId, payload, requestId) {
      const { reason, ...updates } = payload;
      const job = await Job.findByIdAndUpdate(jobId, { $set: updates }, { new: true }).lean();
      if (!job) throw Errors.notFound('Job listing not found');

      await writeAudit({
        actorUserId: actor.id,
        actorRole: actor.role,
        action: 'ADMIN_JOB_UPDATE',
        targetType: 'Job',
        targetId: jobId,
        reason,
        metadata: updates,
        requestId,
      });

      return { job: { id: job._id.toString(), title: job.title, status: job.status } };
    },

    async deleteJob(actor, jobId, reason, requestId) {
      const job = await Job.findByIdAndUpdate(
        jobId,
        { $set: { status: 'archived' } },
        { new: true }
      ).lean();
      if (!job) throw Errors.notFound('Job listing not found');

      await writeAudit({
        actorUserId: actor.id,
        actorRole: actor.role,
        action: 'ADMIN_JOB_ARCHIVE',
        targetType: 'Job',
        targetId: jobId,
        reason,
        requestId,
      });

      return { archivedJobId: jobId };
    },

    async createRole(actor, payload, requestId) {
      const { reason, ...fields } = payload;
      const roleDoc = await CareerRole.create(fields);
      await writeAudit({
        actorUserId: actor.id,
        actorRole: actor.role,
        action: 'ADMIN_ROLE_CREATE',
        targetType: 'CareerRole',
        targetId: roleDoc._id,
        reason,
        requestId,
      });
      return { role: { id: roleDoc._id.toString(), slug: roleDoc.slug, title: roleDoc.title } };
    },

    async updateRole(actor, roleId, payload, requestId) {
      const { reason, ...fields } = payload;
      const roleDoc = await CareerRole.findByIdAndUpdate(
        roleId,
        { $set: fields },
        { new: true }
      ).lean();
      if (!roleDoc) throw Errors.notFound('Career role not found');
      await writeAudit({
        actorUserId: actor.id,
        actorRole: actor.role,
        action: 'ADMIN_ROLE_UPDATE',
        targetType: 'CareerRole',
        targetId: roleId,
        reason,
        requestId,
      });
      return { role: { id: roleDoc._id.toString(), slug: roleDoc.slug, title: roleDoc.title } };
    },

    async createSkill(actor, payload, requestId) {
      const { reason, ...fields } = payload;
      const skill = await Skill.create(fields);
      await writeAudit({
        actorUserId: actor.id,
        actorRole: actor.role,
        action: 'ADMIN_SKILL_CREATE',
        targetType: 'Skill',
        targetId: skill._id,
        reason,
        requestId,
      });
      return {
        skill: { id: skill._id.toString(), canonicalName: skill.canonicalName, slug: skill.slug },
      };
    },

    async createAssessment(actor, payload, requestId) {
      const { reason, ...fields } = payload;
      validateAssessmentQuestions(fields.questions || []);

      const assessment = await Assessment.create({
        ...fields,
        validationStatus: fields.isPublished ? 'human_verified' : 'ai_draft',
      });

      await writeAudit({
        actorUserId: actor.id,
        actorRole: actor.role,
        action: 'ADMIN_ASSESSMENT_CREATE',
        targetType: 'Assessment',
        targetId: assessment._id,
        reason,
        requestId,
      });

      return {
        assessment: {
          id: assessment._id.toString(),
          title: assessment.title,
          isPublished: assessment.isPublished,
        },
      };
    },

    async updateAssessment(actor, assessmentId, payload, requestId) {
      const { reason, ...fields } = payload;
      const existing = await Assessment.findById(assessmentId);
      if (!existing) throw Errors.notFound('Assessment not found');

      if (fields.questions) {
        validateAssessmentQuestions(fields.questions);
        existing.questions = fields.questions;
      }
      if (fields.title !== undefined) existing.title = fields.title;
      if (fields.isPublished !== undefined) {
        if (fields.isPublished) {
          validateAssessmentQuestions(existing.questions || []);
          existing.validationStatus = 'human_verified';
        }
        existing.isPublished = fields.isPublished;
      }
      await existing.save();

      await writeAudit({
        actorUserId: actor.id,
        actorRole: actor.role,
        action: 'ADMIN_ASSESSMENT_UPDATE',
        targetType: 'Assessment',
        targetId: assessmentId,
        reason,
        requestId,
      });

      return {
        assessment: {
          id: existing._id.toString(),
          title: existing.title,
          isPublished: existing.isPublished,
        },
      };
    },

    async listFeedback({ page = 1, limit = 20, status } = {}) {
      const filter = status ? { status } : {};
      const skip = (page - 1) * limit;
      const [docs, totalItems] = await Promise.all([
        UserFeedback.find(filter)
          .populate('userId', 'fullName email')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        UserFeedback.countDocuments(filter),
      ]);

      return {
        feedback: docs.map((f) => ({
          id: f._id.toString(),
          category: f.category,
          module: f.module || null,
          subject: f.subject,
          message: f.message,
          status: f.status,
          adminNotes: f.adminNotes || '',
          userEmail: f.userId?.email || null,
          createdAt: f.createdAt,
        })),
        pagination: {
          page,
          limit,
          totalItems,
          totalPages: Math.max(1, Math.ceil(totalItems / limit)),
        },
      };
    },

    async updateFeedback(actor, feedbackId, { status, adminNotes, reason }, requestId) {
      const doc = await UserFeedback.findByIdAndUpdate(
        feedbackId,
        {
          $set: {
            status,
            ...(adminNotes !== undefined ? { adminNotes } : {}),
            resolvedByAdminId: actor.id,
          },
        },
        { new: true }
      ).lean();
      if (!doc) throw Errors.notFound('Feedback item not found');

      await writeAudit({
        actorUserId: actor.id,
        actorRole: actor.role,
        action: 'ADMIN_FEEDBACK_UPDATE',
        targetType: 'UserFeedback',
        targetId: feedbackId,
        reason,
        metadata: { status },
        requestId,
      });

      return { feedback: { id: doc._id.toString(), status: doc.status } };
    },

    async listAiUsage({ page = 1, limit = 20, feature, status } = {}) {
      const filter = {};
      if (feature) filter.feature = feature;
      if (status) filter.status = status;
      const skip = (page - 1) * limit;

      const [logs, totalItems] = await Promise.all([
        AiUsageLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        AiUsageLog.countDocuments(filter),
      ]);

      return {
        logs: logs.map((l) => ({
          id: l._id.toString(),
          requestId: l.requestId,
          feature: l.feature,
          provider: l.provider,
          model: l.model,
          inputTokens: l.inputTokens,
          outputTokens: l.outputTokens,
          latencyMs: l.latencyMs,
          status: l.status,
          createdAt: l.createdAt,
        })),
        pagination: {
          page,
          limit,
          totalItems,
          totalPages: Math.max(1, Math.ceil(totalItems / limit)),
        },
      };
    },

    async listAuditLogs({ page = 1, limit = 20, targetType } = {}) {
      const filter = targetType ? { targetType } : {};
      const skip = (page - 1) * limit;
      const [logs, totalItems] = await Promise.all([
        AuditLog.find(filter)
          .populate('actorUserId', 'fullName email')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        AuditLog.countDocuments(filter),
      ]);

      return {
        logs: logs.map((l) => ({
          id: l._id.toString(),
          actorRole: l.actorRole,
          actorEmail: l.actorUserId?.email || null,
          action: l.action,
          targetType: l.targetType,
          targetId: l.targetId || null,
          reason: l.reason || '',
          requestId: l.requestId || null,
          createdAt: l.createdAt,
        })),
        pagination: {
          page,
          limit,
          totalItems,
          totalPages: Math.max(1, Math.ceil(totalItems / limit)),
        },
      };
    },
  };
}
