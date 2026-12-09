import { z } from 'zod';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Must be a valid 24-character ObjectId');

const reasonField = z
  .string()
  .trim()
  .min(3, 'Audit reason (min 3 chars) is required for admin mutations')
  .max(500);

export const idParamSchema = z.object({ id: objectIdSchema });

export const adminPaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  search: z.string().trim().max(100).optional(),
  role: z.enum(['user', 'admin']).optional(),
  status: z.string().trim().max(40).optional(),
  feature: z.string().trim().max(50).optional(),
  targetType: z.string().trim().max(50).optional(),
});

export const adminUpdateUserBodySchema = z.object({
  role: z.enum(['user', 'admin']).optional(),
  accountStatus: z.enum(['active', 'suspended', 'deleted']).optional(),
  reason: reasonField,
});

export const adminDeleteWithReasonSchema = z.object({
  reason: reasonField,
});

export const adminCreateJobBodySchema = z.object({
  title: z.string().trim().min(2).max(150),
  companyName: z.string().trim().min(2).max(120),
  opportunityType: z.enum(['internship', 'full_time']),
  workMode: z.enum(['remote', 'hybrid', 'onsite']),
  location: z.string().trim().min(2).max(120),
  experienceLevel: z.enum(['fresher', '0_1_years', '1_3_years', '3_plus_years']).default('fresher'),
  description: z.string().trim().min(10).max(10000),
  applyUrl: z.string().trim().url(),
  isDemoData: z.boolean().default(false),
  reason: reasonField,
});

export const adminUpdateJobBodySchema = z.object({
  title: z.string().trim().min(2).max(150).optional(),
  status: z.enum(['active', 'expired', 'archived']).optional(),
  workMode: z.enum(['remote', 'hybrid', 'onsite']).optional(),
  location: z.string().trim().min(2).max(120).optional(),
  reason: reasonField,
});

export const adminRoleBodySchema = z.object({
  slug: z.string().trim().min(2).max(80),
  title: z.string().trim().min(2).max(120),
  category: z.enum(['software_engineering', 'data_ai', 'cloud_devops', 'product_design']),
  description: z.string().trim().min(5).max(1000),
  isActive: z.boolean().default(true),
  reason: reasonField,
});

export const adminSkillBodySchema = z.object({
  canonicalName: z.string().trim().min(1).max(100),
  slug: z.string().trim().min(1).max(100),
  aliases: z.array(z.string().trim().min(1)).default([]),
  category: z.enum([
    'language',
    'framework',
    'database',
    'cloud_devops',
    'ml_ai',
    'cs_fundamentals',
    'tool',
    'soft_skill',
  ]),
  reason: reasonField,
});

const questionDraftSchema = z.object({
  questionId: z.string().trim().min(1),
  prompt: z.string().trim().min(10),
  topic: z.string().trim().min(1),
  difficultyTier: z.enum(['beginner', 'intermediate', 'advanced']).default('intermediate'),
  options: z.array(z.string().trim().min(1)).length(4),
  correctOptionIndex: z.number().int().min(0).max(3),
  explanation: z.string().trim().min(10),
});

export const adminAssessmentBodySchema = z.object({
  title: z.string().trim().min(3).max(150),
  category: z.enum([
    'technical_mcq',
    'aptitude',
    'logical_reasoning',
    'role_specific',
    'topic_quiz',
  ]),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('intermediate'),
  durationMinutes: z.coerce.number().int().min(5).max(120).default(15),
  isAdaptive: z.boolean().default(false),
  isPublished: z.boolean().default(false),
  skillIds: z.array(objectIdSchema).default([]),
  questions: z.array(questionDraftSchema).min(1),
  reason: reasonField,
});

export const adminUpdateAssessmentBodySchema = z.object({
  title: z.string().trim().min(3).max(150).optional(),
  isPublished: z.boolean().optional(),
  questions: z.array(questionDraftSchema).min(1).optional(),
  reason: reasonField,
});

export const adminUpdateFeedbackBodySchema = z.object({
  status: z.enum(['open', 'in_review', 'resolved', 'dismissed']),
  adminNotes: z.string().trim().max(1000).optional(),
  reason: reasonField,
});
