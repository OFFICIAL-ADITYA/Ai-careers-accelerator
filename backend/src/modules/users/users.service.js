import bcrypt from 'bcrypt';
import { assertOwnership } from '../../middleware/ownership.middleware.js';
import {
  AiUsageLog,
  Application,
  AssessmentAttempt,
  AuditLog,
  CareerRole,
  CareerScore,
  Conversation,
  Interview,
  InterviewQuestion,
  JobRecommendation,
  Message,
  Notification,
  RefreshToken,
  Resume,
  ResumeAnalysis,
  Roadmap,
  RoadmapProgress,
  SavedJob,
  SkillGap,
  User,
  UserFeedback,
  UserProfile,
  UserSkill,
} from '../../models/index.js';
import { Errors } from '../../utils/AppError.js';

export function createUsersService({ storageClient, logger } = {}) {
  return {
    async getMe(userId) {
      const [user, profile] = await Promise.all([
        User.findById(userId).select('-passwordHash').lean(),
        UserProfile.findOne({ userId }).lean(),
      ]);

      if (!user) {
        throw Errors.notFound('User account not found');
      }

      return {
        user: {
          id: user._id.toString(),
          email: user.email,
          fullName: user.fullName,
          role: user.role,
          isEmailVerified: user.isEmailVerified,
          accountStatus: user.accountStatus,
          lastLoginAt: user.lastLoginAt,
          createdAt: user.createdAt,
        },
        profile: profile || null,
      };
    },

    async completeOnboarding(userId, payload) {
      const roleDoc = await CareerRole.findOne({
        _id: payload.primaryTargetRoleId,
        isActive: true,
      }).lean();

      if (!roleDoc) {
        throw Errors.validation('Selected target career role does not exist or is inactive', [
          { field: 'body.primaryTargetRoleId', message: 'Invalid career role' },
        ]);
      }

      const profile = await UserProfile.findOneAndUpdate(
        { userId },
        {
          $set: {
            careerProfileType: payload.careerProfileType,
            primaryTargetRoleId: roleDoc._id,
            experienceLevel: payload.experienceLevel,
            preferredWorkModes: payload.preferredWorkModes,
            preferredLocations: payload.preferredLocations,
            weeklyLearningHours: payload.weeklyLearningHours,
            aiPersonalizationConsent: payload.aiPersonalizationConsent,
            onboardingCompleted: true,
          },
          $addToSet: {
            targetRoleIds: roleDoc._id,
          },
        },
        { new: true, upsert: true, runValidators: true }
      ).lean();

      // Seed initial empty-state skill gap benchmark for the chosen target role if none exists
      await SkillGap.findOneAndUpdate(
        { userId, careerRoleId: roleDoc._id },
        {
          $setOnInsert: {
            userId,
            careerRoleId: roleDoc._id,
            compatibilityPercent: 0,
            matchedSkills: [],
            missingMandatorySkills: (roleDoc.requiredSkills || [])
              .filter((r) => r.importance === 'mandatory')
              .map((r, index) => ({
                skillId: r.skillId,
                priorityRank: index + 1,
                recommendedResources: [],
              })),
            missingOptionalSkills: (roleDoc.requiredSkills || [])
              .filter((r) => r.importance === 'optional')
              .map((r, index) => ({
                skillId: r.skillId,
                priorityRank: index + 1,
              })),
            recommendedProjects: [],
            computedAt: new Date(),
          },
        },
        { upsert: true, new: true }
      );

      return { profile };
    },

    async updateProfile(userId, payload) {
      if (payload.primaryTargetRoleId) {
        const exists = await CareerRole.exists({
          _id: payload.primaryTargetRoleId,
          isActive: true,
        });
        if (!exists) {
          throw Errors.validation('Selected primaryTargetRoleId is invalid');
        }
      }

      if (payload.fullName) {
        await User.findByIdAndUpdate(
          userId,
          { $set: { fullName: payload.fullName } },
          { runValidators: true }
        );
      }

      const profileUpdates = { ...payload };
      delete profileUpdates.fullName;

      if (Object.keys(profileUpdates).length > 0) {
        await UserProfile.findOneAndUpdate(
          { userId },
          { $set: profileUpdates },
          { new: true, runValidators: true }
        );
      }

      return this.getMe(userId);
    },

    async exportUserData(userId) {
      const [
        user,
        profile,
        resumes,
        resumeAnalyses,
        userSkills,
        skillGaps,
        interviews,
        assessmentAttempts,
        roadmaps,
        applications,
        careerScores,
        notifications,
        feedback,
      ] = await Promise.all([
        User.findById(userId).select('-passwordHash').lean(),
        UserProfile.findOne({ userId }).lean(),
        Resume.find({ userId }).lean(),
        ResumeAnalysis.find({ userId }).lean(),
        UserSkill.find({ userId }).lean(),
        SkillGap.find({ userId }).lean(),
        Interview.find({ userId }).lean(),
        AssessmentAttempt.find({ userId }).lean(),
        Roadmap.find({ userId }).lean(),
        Application.find({ userId }).lean(),
        CareerScore.find({ userId }).lean(),
        Notification.find({ userId }).lean(),
        UserFeedback.find({ userId }).lean(),
      ]);

      return {
        exportedAt: new Date().toISOString(),
        user,
        profile,
        resumes,
        resumeAnalyses,
        userSkills,
        skillGaps,
        interviews,
        assessmentAttempts,
        roadmaps,
        applications,
        careerScores,
        notifications,
        feedback,
      };
    },

    async deleteAccount(userId, { password, requestId }) {
      const user = await User.findById(userId).select('+passwordHash');
      if (!user) {
        throw Errors.notFound('User account not found');
      }

      const validPassword = await bcrypt.compare(password, user.passwordHash);
      if (!validPassword) {
        throw Errors.unauthorized('Password confirmation failed');
      }

      // 1. Delete stored resume files from private object storage
      const userResumes = await Resume.find({ userId }, { storageKey: 1 }).lean();
      if (storageClient && userResumes.length > 0) {
        await Promise.all(
          userResumes.map((resume) =>
            storageClient.deletePrivateFile(resume.storageKey).catch((err) => {
              logger?.warn(
                { err, storageKey: resume.storageKey, requestId },
                'Failed to delete resume object during account deletion'
              );
            })
          )
        );
      }

      // 2. Purge all user-owned MongoDB collections
      await Promise.all([
        UserProfile.deleteMany({ userId }),
        RefreshToken.deleteMany({ userId }),
        Resume.deleteMany({ userId }),
        ResumeAnalysis.deleteMany({ userId }),
        UserSkill.deleteMany({ userId }),
        SkillGap.deleteMany({ userId }),
        JobRecommendation.deleteMany({ userId }),
        SavedJob.deleteMany({ userId }),
        Interview.deleteMany({ userId }),
        InterviewQuestion.deleteMany({ userId }),
        AssessmentAttempt.deleteMany({ userId }),
        Roadmap.deleteMany({ userId }),
        RoadmapProgress.deleteMany({ userId }),
        Application.deleteMany({ userId }),
        CareerScore.deleteMany({ userId }),
        Conversation.deleteMany({ userId }),
        Message.deleteMany({ userId }),
        Notification.deleteMany({ userId }),
        UserFeedback.deleteMany({ userId }),
      ]);

      // 3. Anonymize telemetry logs & write immutable audit log
      await AiUsageLog.updateMany({ userId }, { $unset: { userId: 1 } });
      await User.deleteOne({ _id: userId });

      await AuditLog.create({
        actorRole: user.role,
        action: 'USER_ACCOUNT_DELETE',
        targetType: 'users',
        targetId: String(userId),
        reason: 'Self-service account deletion requested by user',
        metadata: { deletedResumesCount: userResumes.length },
        requestId,
      });

      return { deleted: true };
    },

    async listNotifications(userId, { page = 1, limit = 20, unreadOnly = false }) {
      const filter = { userId, ...(unreadOnly ? { isRead: false } : {}) };
      const skip = (page - 1) * limit;

      const [items, totalItems, unreadCount] = await Promise.all([
        Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        Notification.countDocuments(filter),
        Notification.countDocuments({ userId, isRead: false }),
      ]);

      const totalPages = Math.max(1, Math.ceil(totalItems / limit));

      return {
        items,
        unreadCount,
        pagination: {
          page,
          limit,
          totalItems,
          totalPages,
          hasNextPage: page < totalPages,
        },
      };
    },

    async markNotificationRead(userId, notificationId) {
      const notification = await Notification.findById(notificationId);
      assertOwnership(notification, userId);

      if (!notification.isRead) {
        notification.isRead = true;
        notification.readAt = new Date();
        await notification.save();
      }

      return notification.toObject();
    },

    async listActiveRoles() {
      return CareerRole.find({ isActive: true })
        .select('slug title category description')
        .sort({ title: 1 })
        .lean();
    },
  };
}
