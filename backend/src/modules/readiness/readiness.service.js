import {
  AssessmentAttempt,
  CareerScore,
  Interview,
  ResumeAnalysis,
  SkillGap,
  UserProfile,
} from '../../models/index.js';

export const PILLAR_WEIGHTS = {
  ats: 0.25,
  skillCompatibility: 0.3,
  assessment: 0.2,
  interview: 0.15,
  portfolio: 0.1,
};

export const READINESS_DISCLAIMER =
  'Measures structured career preparation readiness based on evaluated milestones — not the probability of getting hired.';

/**
 * Pure deterministic calculator following Module 8 CRS weights & missing-pillar normalization.
 */
export function computeWeightedReadinessFromPillars({
  atsScore = null,
  skillCompatibilityScore = null,
  assessmentScore = null,
  interviewScore = null,
  portfolioScore = null,
} = {}) {
  const pillars = {
    ats: {
      score: typeof atsScore === 'number' ? Number(atsScore) : null,
      weight: PILLAR_WEIGHTS.ats,
      evaluated: typeof atsScore === 'number' && !Number.isNaN(atsScore),
    },
    skillCompatibility: {
      score: typeof skillCompatibilityScore === 'number' ? Number(skillCompatibilityScore) : null,
      weight: PILLAR_WEIGHTS.skillCompatibility,
      evaluated:
        typeof skillCompatibilityScore === 'number' && !Number.isNaN(skillCompatibilityScore),
    },
    assessment: {
      score: typeof assessmentScore === 'number' ? Number(assessmentScore) : null,
      weight: PILLAR_WEIGHTS.assessment,
      evaluated: typeof assessmentScore === 'number' && !Number.isNaN(assessmentScore),
    },
    interview: {
      score: typeof interviewScore === 'number' ? Number(interviewScore) : null,
      weight: PILLAR_WEIGHTS.interview,
      evaluated: typeof interviewScore === 'number' && !Number.isNaN(interviewScore),
    },
    portfolio: {
      score: typeof portfolioScore === 'number' ? Number(portfolioScore) : null,
      weight: PILLAR_WEIGHTS.portfolio,
      evaluated: typeof portfolioScore === 'number' && !Number.isNaN(portfolioScore),
    },
  };

  let weightedSum = 0;
  let evaluatedWeightSum = 0;

  for (const pillar of Object.values(pillars)) {
    if (pillar.evaluated && pillar.score !== null) {
      weightedSum += pillar.score * pillar.weight;
      evaluatedWeightSum += pillar.weight;
    }
  }

  if (evaluatedWeightSum <= 0) {
    return {
      readinessScore: null,
      readinessStatus: 'provisional',
      evaluatedWeightSum: 0,
      pillars,
    };
  }

  const normalizedWeightSum = Number(evaluatedWeightSum.toFixed(2));
  const readinessScore = Math.round((weightedSum / evaluatedWeightSum) * 10) / 10;
  const readinessStatus = normalizedWeightSum >= 0.99 ? 'complete' : 'provisional';

  return {
    readinessScore,
    readinessStatus,
    evaluatedWeightSum: normalizedWeightSum,
    pillars,
  };
}

export function generateNextBestActions(pillars) {
  const actions = [];
  if (!pillars.ats?.evaluated || pillars.ats.score < 70) {
    actions.push({
      id: 'action-ats',
      title: !pillars.ats?.evaluated
        ? 'Upload & Analyze Your Resume'
        : 'Improve Resume ATS Alignment',
      reason: !pillars.ats?.evaluated
        ? 'ATS pillar is currently Not Evaluated (25% weight).'
        : `Estimated ATS score is ${pillars.ats.score}/100; target 75+.`,
      actionPath: '/resumes',
      priority: 'high',
    });
  }
  if (!pillars.skillCompatibility?.evaluated || pillars.skillCompatibility.score < 70) {
    actions.push({
      id: 'action-skills',
      title: 'Close Priority Mandatory Skill Gaps',
      reason: !pillars.skillCompatibility?.evaluated
        ? 'Skill Compatibility pillar is Not Evaluated (30% weight).'
        : `Role skill match is ${pillars.skillCompatibility.score}%.`,
      actionPath: '/skills',
      priority: 'high',
    });
  }
  if (!pillars.assessment?.evaluated || pillars.assessment.score < 75) {
    actions.push({
      id: 'action-assessments',
      title: 'Complete a Timed Technical Assessment',
      reason: !pillars.assessment?.evaluated
        ? 'Assessment pillar is Not Evaluated (20% weight); earn verified skill badges.'
        : `Latest quiz score is ${pillars.assessment.score}%; review weak topics.`,
      actionPath: '/assessments',
      priority: 'medium',
    });
  }
  if (!pillars.interview?.evaluated || pillars.interview.score < 75) {
    actions.push({
      id: 'action-interviews',
      title: 'Run an AI Mock Interview Session',
      reason: !pillars.interview?.evaluated
        ? 'Interview pillar is Not Evaluated (15% weight).'
        : `Latest interview score is ${pillars.interview.score}/100.`,
      actionPath: '/interviews',
      priority: 'medium',
    });
  }
  actions.push({
    id: 'action-roadmap',
    title: 'Follow Your Personalized Learning Roadmap',
    reason: 'Convert missing skills and weak assessment topics into daily milestones.',
    actionPath: '/roadmap',
    priority: 'normal',
  });
  return actions.slice(0, 4);
}

/**
 * Queries latest evaluated records across modules, recalculates CRS, and stores a snapshot.
 */
export async function recalculateCareerReadiness(userId, triggerSource = 'manual_recalc') {
  const [profile, latestAts, latestAssessment, latestInterview, latestSkillGap] = await Promise.all(
    [
      UserProfile.findOne({ userId }).lean(),
      ResumeAnalysis.findOne({ userId, status: 'completed', estimatedAtsScore: { $ne: null } })
        .sort({ completedAt: -1, createdAt: -1 })
        .lean(),
      AssessmentAttempt.findOne({ userId, status: 'submitted', scorePercent: { $ne: null } })
        .sort({ submittedAt: -1, createdAt: -1 })
        .lean(),
      Interview.findOne({ userId, status: 'completed', overallScore: { $ne: null } })
        .sort({ completedAt: -1, createdAt: -1 })
        .lean(),
      SkillGap.findOne({ userId }).sort({ computedAt: -1, createdAt: -1 }).lean(),
    ]
  );

  let skillGap = latestSkillGap;
  if (
    profile?.primaryTargetRoleId &&
    String(latestSkillGap?.careerRoleId) !== String(profile.primaryTargetRoleId)
  ) {
    skillGap =
      (await SkillGap.findOne({
        userId,
        careerRoleId: profile.primaryTargetRoleId,
      }).lean()) || latestSkillGap;
  }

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

  if (computed.evaluatedWeightSum <= 0 || computed.readinessScore === null) {
    return null;
  }

  return CareerScore.create({
    userId,
    readinessScore: computed.readinessScore,
    readinessStatus: computed.readinessStatus,
    evaluatedWeightSum: computed.evaluatedWeightSum,
    pillars: computed.pillars,
    triggerSource,
  });
}

export async function getReadinessSummary(userId) {
  let latest = await CareerScore.findOne({ userId }).sort({ createdAt: -1 }).lean();
  if (!latest) {
    const recalculated = await recalculateCareerReadiness(userId, 'manual_recalc');
    latest = recalculated ? recalculated.toObject() : null;
  }

  if (!latest) {
    const emptyCalc = computeWeightedReadinessFromPillars();
    return {
      readinessScore: null,
      readinessStatus: 'provisional',
      evaluatedWeightSum: 0,
      pillars: emptyCalc.pillars,
      disclaimer: READINESS_DISCLAIMER,
      nextBestActions: generateNextBestActions(emptyCalc.pillars),
      computedAt: null,
    };
  }

  return {
    readinessScore: latest.readinessScore,
    readinessStatus: latest.readinessStatus,
    evaluatedWeightSum: latest.evaluatedWeightSum,
    pillars: latest.pillars,
    disclaimer: READINESS_DISCLAIMER,
    nextBestActions: generateNextBestActions(latest.pillars),
    computedAt: latest.createdAt,
  };
}

export async function getReadinessHistory(userId, limit = 30) {
  const snapshots = await CareerScore.find({ userId })
    .sort({ createdAt: 1 })
    .limit(Math.min(50, Math.max(1, Number(limit) || 30)))
    .lean();

  return {
    history: snapshots.map((s) => ({
      id: s._id.toString(),
      readinessScore: s.readinessScore,
      readinessStatus: s.readinessStatus,
      evaluatedWeightSum: s.evaluatedWeightSum,
      triggerSource: s.triggerSource,
      recordedAt: s.createdAt,
    })),
  };
}
