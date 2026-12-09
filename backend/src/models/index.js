import { AiUsageLog } from './aiUsageLog.model.js';
import { Application } from './application.model.js';
import { Assessment } from './assessment.model.js';
import { AssessmentAttempt } from './assessmentAttempt.model.js';
import { AuditLog } from './auditLog.model.js';
import { CareerRole } from './careerRole.model.js';
import { CareerScore } from './careerScore.model.js';
import { Conversation } from './conversation.model.js';
import { Interview } from './interview.model.js';
import { InterviewQuestion } from './interviewQuestion.model.js';
import { Job } from './job.model.js';
import { JobRecommendation } from './jobRecommendation.model.js';
import { Message } from './message.model.js';
import { Notification } from './notification.model.js';
import { RefreshToken } from './refreshToken.model.js';
import { Resume } from './resume.model.js';
import { ResumeAnalysis } from './resumeAnalysis.model.js';
import { Roadmap } from './roadmap.model.js';
import { RoadmapProgress } from './roadmapProgress.model.js';
import { SavedJob } from './savedJob.model.js';
import { Skill } from './skill.model.js';
import { SkillGap } from './skillGap.model.js';
import { User } from './user.model.js';
import { UserFeedback } from './userFeedback.model.js';
import { UserProfile } from './userProfile.model.js';
import { UserSkill } from './userSkill.model.js';

export const ALL_MODELS = Object.freeze([
  User,
  UserProfile,
  RefreshToken,
  Resume,
  ResumeAnalysis,
  CareerRole,
  Skill,
  UserSkill,
  SkillGap,
  Job,
  JobRecommendation,
  SavedJob,
  Interview,
  InterviewQuestion,
  Assessment,
  AssessmentAttempt,
  Roadmap,
  RoadmapProgress,
  Application,
  CareerScore,
  Conversation,
  Message,
  Notification,
  AiUsageLog,
  AuditLog,
  UserFeedback,
]);

/**
 * Ensures indexes exist for all 26 collections cleanly.
 */
export async function ensureAllIndexes() {
  await Promise.all(ALL_MODELS.map((Model) => Model.createIndexes()));
}

export {
  AiUsageLog,
  Application,
  Assessment,
  AssessmentAttempt,
  AuditLog,
  CareerRole,
  CareerScore,
  Conversation,
  Interview,
  InterviewQuestion,
  Job,
  JobRecommendation,
  Message,
  Notification,
  RefreshToken,
  Resume,
  ResumeAnalysis,
  Roadmap,
  RoadmapProgress,
  SavedJob,
  Skill,
  SkillGap,
  User,
  UserFeedback,
  UserProfile,
  UserSkill,
};
