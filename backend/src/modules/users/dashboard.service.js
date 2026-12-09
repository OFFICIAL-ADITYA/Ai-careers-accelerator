import {
  Application,
  AssessmentAttempt,
  CareerScore,
  Interview,
  Job,
  JobRecommendation,
  Notification,
  ResumeAnalysis,
  Roadmap,
  SkillGap,
  UserProfile,
} from '../../models/index.js';
import {
  READINESS_DISCLAIMER,
  computeWeightedReadinessFromPillars,
  generateNextBestActions,
  getReadinessHistory,
} from '../readiness/readiness.service.js';

/**
 * Aggregates KPI summary, CRS pillars/history, active roadmap progress, matched jobs, and activity
 * into a single responsive payload for `/dashboard`.
 */
export async function getUserDashboardOverview(userId) {
  const [
    profile,
    latestScore,
    readinessHistory,
    latestAts,
    latestAssessment,
    latestInterview,
    latestSkillGap,
    activeRoadmap,
    applicationStats,
    topRecs,
    recentNotifications,
  ] = await Promise.all([
    UserProfile.findOne({ userId }).populate('primaryTargetRoleId', 'title slug').lean(),
    CareerScore.findOne({ userId }).sort({ createdAt: -1 }).lean(),
    getReadinessHistory(userId, 15),
    ResumeAnalysis.findOne({ userId, status: 'completed' })
      .sort({ completedAt: -1, createdAt: -1 })
      .lean(),
    AssessmentAttempt.findOne({ userId, status: 'submitted' })
      .populate('assessmentId', 'title')
      .sort({ submittedAt: -1 })
      .lean(),
    Interview.findOne({ userId, status: 'completed' }).sort({ completedAt: -1 }).lean(),
    SkillGap.findOne({ userId }).sort({ computedAt: -1, createdAt: -1 }).lean(),
    Roadmap.findOne({ userId, status: { $in: ['active', 'processing'] } })
      .populate('careerRoleId', 'title')
      .sort({ createdAt: -1 })
      .lean(),
    Application.aggregate([
      { $match: { userId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]).catch(() => []),
    JobRecommendation.find({ userId, expiresAt: { $gt: new Date() } })
      .populate('jobId', 'title companyName workMode opportunityType location isDemoData')
      .sort({ compatibilityScore: -1 })
      .limit(4)
      .lean(),
    Notification.find({ userId }).sort({ createdAt: -1 }).limit(5).lean(),
  ]);

  let skillGap = latestSkillGap;
  if (
    profile?.primaryTargetRoleId?._id &&
    String(latestSkillGap?.careerRoleId) !== String(profile.primaryTargetRoleId._id)
  ) {
    skillGap =
      (await SkillGap.findOne({
        userId,
        careerRoleId: profile.primaryTargetRoleId._id,
      }).lean()) || latestSkillGap;
  }

  const skillCompatibility = skillGap ? skillGap.compatibilityPercent : null;

  let readiness;
  if (latestScore) {
    readiness = {
      readinessScore: latestScore.readinessScore,
      readinessStatus: latestScore.readinessStatus,
      evaluatedWeightSum: latestScore.evaluatedWeightSum,
      pillars: latestScore.pillars,
      disclaimer: READINESS_DISCLAIMER,
      nextBestActions: generateNextBestActions(latestScore.pillars),
      computedAt: latestScore.createdAt,
    };
  } else {
    const hasEvaluatedSkillGap = Boolean(
      skillGap && (skillGap.compatibilityPercent > 0 || (skillGap.matchedSkills || []).length > 0)
    );
    const computed = computeWeightedReadinessFromPillars({
      atsScore: latestAts?.estimatedAtsScore ?? null,
      skillCompatibilityScore: hasEvaluatedSkillGap ? Number(skillGap.compatibilityPercent) : null,
      assessmentScore: latestAssessment?.scorePercent ?? null,
      interviewScore: latestInterview?.overallScore ?? null,
      portfolioScore: null,
    });
    readiness = {
      readinessScore: computed.readinessScore,
      readinessStatus: computed.readinessStatus,
      evaluatedWeightSum: computed.evaluatedWeightSum,
      pillars: computed.pillars,
      disclaimer: READINESS_DISCLAIMER,
      nextBestActions: generateNextBestActions(computed.pillars),
      computedAt: null,
    };
  }

  let matchedJobs = topRecs
    .filter((r) => r.jobId)
    .map((r) => ({
      id: r.jobId._id.toString(),
      title: r.jobId.title,
      companyName: r.jobId.companyName,
      workMode: r.jobId.workMode,
      opportunityType: r.jobId.opportunityType,
      isDemoData: Boolean(r.jobId.isDemoData),
      compatibilityScore: r.compatibilityScore,
    }));

  if (matchedJobs.length === 0) {
    const fallbackJobs = await Job.find({ status: 'active' })
      .sort({ createdAt: -1 })
      .limit(3)
      .lean();
    matchedJobs = fallbackJobs.map((j) => ({
      id: j._id.toString(),
      title: j.title,
      companyName: j.companyName,
      workMode: j.workMode,
      opportunityType: j.opportunityType,
      isDemoData: Boolean(j.isDemoData),
      compatibilityScore: null,
    }));
  }

  const totalApplications = applicationStats.reduce((sum, s) => sum + (s.count || 0), 0);

  return {
    targetRole: profile?.primaryTargetRoleId
      ? {
          id: profile.primaryTargetRoleId._id.toString(),
          title: profile.primaryTargetRoleId.title,
        }
      : null,
    readiness,
    readinessHistory: readinessHistory.history || [],
    kpis: {
      estimatedAtsScore: latestAts?.estimatedAtsScore ?? null,
      skillCompatibilityPercent: skillCompatibility,
      latestAssessmentScore: latestAssessment?.scorePercent ?? null,
      latestInterviewScore: latestInterview?.overallScore ?? null,
      totalApplications,
    },
    learningProgress: activeRoadmap
      ? {
          roadmapId: activeRoadmap._id.toString(),
          durationDays: activeRoadmap.durationDays,
          status: activeRoadmap.status,
          totalTasksCount: activeRoadmap.totalTasksCount || 0,
          completedTasksCount: activeRoadmap.completedTasksCount || 0,
          percentComplete:
            activeRoadmap.totalTasksCount > 0
              ? Math.round(
                  (activeRoadmap.completedTasksCount / activeRoadmap.totalTasksCount) * 100
                )
              : 0,
        }
      : null,
    matchedJobs,
    recentActivity: recentNotifications.map((n) => ({
      id: n._id.toString(),
      type: n.type,
      title: n.title,
      message: n.message,
      actionUrl: n.actionUrl || '/notifications',
      isRead: Boolean(n.isRead),
      createdAt: n.createdAt,
    })),
  };
}
