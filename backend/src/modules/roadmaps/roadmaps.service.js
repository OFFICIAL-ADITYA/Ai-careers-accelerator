import { assertOwnership } from '../../middleware/ownership.middleware.js';
import {
  AiUsageLog,
  AssessmentAttempt,
  CareerRole,
  Notification,
  Roadmap,
  RoadmapProgress,
  SkillGap,
  UserProfile,
} from '../../models/index.js';
import { Errors } from '../../utils/AppError.js';

const STALE_ROADMAP_MS = 120 * 1000;

export function createRoadmapsService({ pythonClient, logger }) {
  const activeJobs = new Set();

  async function reapStaleRoadmaps(userId) {
    const cutoff = new Date(Date.now() - STALE_ROADMAP_MS);
    await Roadmap.updateMany(
      {
        ...(userId ? { userId } : {}),
        status: 'processing',
        $or: [{ startedAt: { $lte: cutoff } }, { createdAt: { $lte: cutoff } }],
      },
      { $set: { status: 'failed' } }
    );
  }

  async function executeRoadmapGeneration({
    roadmapId,
    userId,
    roleDoc,
    durationDays,
    weeklyHours,
    requestId,
  }) {
    try {
      const [skillGap, latestAttempts] = await Promise.all([
        SkillGap.findOne({ userId, careerRoleId: roleDoc._id })
          .populate('missingMandatorySkills.skillId', 'canonicalName')
          .populate('missingOptionalSkills.skillId', 'canonicalName')
          .lean(),
        AssessmentAttempt.find({ userId, status: 'submitted' })
          .sort({ submittedAt: -1 })
          .limit(3)
          .lean(),
      ]);

      const gaps = [
        ...(skillGap?.missingMandatorySkills || []).map((g) => g.skillId?.canonicalName),
        ...(skillGap?.missingOptionalSkills || []).map((g) => g.skillId?.canonicalName),
      ].filter(Boolean);

      const weakTopics = latestAttempts.flatMap((a) => (a.weakTopics || []).map((w) => w.topic));

      const pyRes = await pythonClient.generateRoadmap(
        {
          targetRole: roleDoc.title,
          durationDays,
          weeklyHours,
          gaps: gaps.slice(0, 10),
          weakTopics: [...new Set(weakTopics)].slice(0, 8),
        },
        { requestId }
      );

      const tasks = (pyRes.dailyTasks || []).map((t) => ({
        roadmapId,
        userId,
        weekNumber: t.weekNumber,
        dayNumber: t.dayNumber,
        taskTitle: t.taskTitle,
        taskType: t.taskType,
        isCompleted: false,
      }));

      await Roadmap.updateMany(
        { userId, status: 'active', _id: { $ne: roadmapId } },
        { $set: { status: 'archived' } }
      );

      await RoadmapProgress.deleteMany({ roadmapId, userId });
      if (tasks.length > 0) {
        await RoadmapProgress.insertMany(tasks);
      }

      await Roadmap.updateOne(
        { _id: roadmapId },
        {
          $set: {
            status: 'active',
            milestones: pyRes.milestones || [],
            totalTasksCount: tasks.length,
            completedTasksCount: 0,
          },
        }
      );

      const usage = pyRes.tokenUsage;
      if (usage && (usage.provider === 'gemini' || usage.provider === 'openai')) {
        await AiUsageLog.create({
          userId,
          requestId: requestId || 'roadmap-gen',
          feature: 'roadmap_gen',
          provider: usage.provider,
          model: usage.model || 'unknown',
          promptVersion: 'v1.0',
          inputTokens: usage.prompt_tokens || 0,
          outputTokens: usage.completion_tokens || 0,
          latencyMs: usage.latency_ms || 0,
          status: 'success',
        });
      }

      await Notification.create({
        userId,
        type: 'roadmap_ready',
        title: `${durationDays}-day learning roadmap ready`,
        message: `Your personalized ${roleDoc.title} study plan (${tasks.length} tasks) is active.`,
        actionUrl: '/roadmap',
      });
    } catch (err) {
      logger?.error({ err, roadmapId: roadmapId.toString() }, 'Async roadmap generation failed');
      await Roadmap.updateOne({ _id: roadmapId }, { $set: { status: 'failed' } });
    }
  }

  function dispatchJob(params) {
    const job = executeRoadmapGeneration(params).finally(() => activeJobs.delete(job));
    activeJobs.add(job);
  }

  return {
    async waitForPendingJobs() {
      while (activeJobs.size > 0) {
        await Promise.allSettled([...activeJobs]);
      }
    },

    async startGeneration(userId, body, { requestId } = {}) {
      let roleId = body.careerRoleId;
      let weeklyHours = body.weeklyHoursBudget || 10;

      if (!roleId) {
        const profile = await UserProfile.findOne({ userId }).lean();
        roleId = profile?.primaryTargetRoleId;
        if (!body.weeklyHoursBudget && profile?.weeklyLearningHours) {
          weeklyHours = profile.weeklyLearningHours;
        }
      }

      const roleDoc = roleId
        ? await CareerRole.findById(roleId).lean()
        : await CareerRole.findOne({ isActive: true }).lean();

      if (!roleDoc) {
        throw Errors.validation('Target career role is required before generating a roadmap');
      }

      const roadmap = await Roadmap.create({
        userId,
        careerRoleId: roleDoc._id,
        durationDays: body.durationDays || 30,
        weeklyHoursBudget: weeklyHours,
        status: 'processing',
        startedAt: new Date(),
        attemptCount: 1,
      });

      dispatchJob({
        roadmapId: roadmap._id,
        userId,
        roleDoc,
        durationDays: roadmap.durationDays,
        weeklyHours,
        requestId,
      });

      return {
        roadmapId: roadmap._id.toString(),
        status: 'processing',
        durationDays: roadmap.durationDays,
      };
    },

    async getActiveRoadmap(userId) {
      await reapStaleRoadmaps(userId);
      let roadmap = await Roadmap.findOne({ userId, status: { $in: ['active', 'processing'] } })
        .populate('careerRoleId', 'title slug')
        .sort({ createdAt: -1 })
        .lean();

      if (!roadmap) {
        roadmap = await Roadmap.findOne({ userId })
          .populate('careerRoleId', 'title slug')
          .sort({ createdAt: -1 })
          .lean();
      }

      if (!roadmap) {
        return { roadmap: null, tasks: [] };
      }

      const tasks = await RoadmapProgress.find({ roadmapId: roadmap._id, userId })
        .sort({ weekNumber: 1, dayNumber: 1 })
        .lean();

      return {
        roadmap: {
          id: roadmap._id.toString(),
          careerRole: roadmap.careerRoleId
            ? { id: roadmap.careerRoleId._id.toString(), title: roadmap.careerRoleId.title }
            : null,
          durationDays: roadmap.durationDays,
          weeklyHoursBudget: roadmap.weeklyHoursBudget,
          status: roadmap.status,
          totalTasksCount: roadmap.totalTasksCount,
          completedTasksCount: roadmap.completedTasksCount,
          milestones: roadmap.milestones || [],
          createdAt: roadmap.createdAt,
        },
        tasks: tasks.map((t) => ({
          id: t._id.toString(),
          weekNumber: t.weekNumber,
          dayNumber: t.dayNumber,
          taskTitle: t.taskTitle,
          taskType: t.taskType,
          isCompleted: t.isCompleted,
          completedAt: t.completedAt || null,
        })),
      };
    },

    async getRoadmapById(userId, roadmapId) {
      await reapStaleRoadmaps(userId);
      const roadmap = await Roadmap.findById(roadmapId)
        .populate('careerRoleId', 'title slug')
        .lean();
      assertOwnership(roadmap, userId, { resourceName: 'Roadmap' });

      const tasks = await RoadmapProgress.find({ roadmapId: roadmap._id, userId })
        .sort({ weekNumber: 1, dayNumber: 1 })
        .lean();

      return {
        roadmap: {
          id: roadmap._id.toString(),
          careerRole: roadmap.careerRoleId
            ? { id: roadmap.careerRoleId._id.toString(), title: roadmap.careerRoleId.title }
            : null,
          durationDays: roadmap.durationDays,
          weeklyHoursBudget: roadmap.weeklyHoursBudget,
          status: roadmap.status,
          totalTasksCount: roadmap.totalTasksCount,
          completedTasksCount: roadmap.completedTasksCount,
          milestones: roadmap.milestones || [],
          createdAt: roadmap.createdAt,
        },
        tasks: tasks.map((t) => ({
          id: t._id.toString(),
          weekNumber: t.weekNumber,
          dayNumber: t.dayNumber,
          taskTitle: t.taskTitle,
          taskType: t.taskType,
          isCompleted: t.isCompleted,
          completedAt: t.completedAt || null,
        })),
      };
    },

    async toggleTask(userId, roadmapId, taskId, isCompleted) {
      const roadmap = await Roadmap.findById(roadmapId).lean();
      assertOwnership(roadmap, userId, { resourceName: 'Roadmap' });

      const existingTask = await RoadmapProgress.findOne({
        _id: taskId,
        roadmapId,
        userId,
      }).lean();
      if (!existingTask) {
        throw Errors.notFound('Roadmap task not found');
      }

      // Guarded atomic transition prevents double-increment / double-decrement race conditions
      const flipped = await RoadmapProgress.findOneAndUpdate(
        {
          _id: taskId,
          roadmapId,
          userId,
          isCompleted: !isCompleted,
        },
        {
          $set: {
            isCompleted,
            completedAt: isCompleted ? new Date() : null,
          },
        },
        { new: true }
      ).lean();

      if (flipped) {
        await Roadmap.updateOne(
          { _id: roadmapId },
          { $inc: { completedTasksCount: isCompleted ? 1 : -1 } }
        );
      }

      const updatedRoadmap = await Roadmap.findById(roadmapId)
        .select('totalTasksCount completedTasksCount')
        .lean();

      return {
        task: {
          id: taskId,
          isCompleted,
          completedAt: flipped ? flipped.completedAt : existingTask.completedAt,
        },
        completedTasksCount: Math.max(0, updatedRoadmap?.completedTasksCount || 0),
        totalTasksCount: updatedRoadmap?.totalTasksCount || 0,
      };
    },

    async recalibrateRoadmap(userId, roadmapId, { requestId } = {}) {
      const roadmap = await Roadmap.findById(roadmapId);
      assertOwnership(roadmap, userId, { resourceName: 'Roadmap' });

      const roleDoc = await CareerRole.findById(roadmap.careerRoleId).lean();
      if (!roleDoc) {
        throw Errors.notFound('Associated career role not found');
      }

      roadmap.status = 'processing';
      roadmap.startedAt = new Date();
      roadmap.attemptCount = (roadmap.attemptCount || 0) + 1;
      await roadmap.save();

      dispatchJob({
        roadmapId: roadmap._id,
        userId,
        roleDoc,
        durationDays: roadmap.durationDays,
        weeklyHours: roadmap.weeklyHoursBudget,
        requestId,
      });

      return {
        roadmapId: roadmap._id.toString(),
        status: 'processing',
      };
    },
  };
}
