import { z } from 'zod';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Must be a valid 24-character ObjectId');

export const createInterviewBodySchema = z.object({
  targetRoleId: objectIdSchema.optional(),
  targetRoleTitle: z.string().trim().min(2).max(120),
  interviewType: z
    .enum(['technical', 'hr', 'behavioral', 'resume_based', 'jd_based', 'company_practice'])
    .default('technical'),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  experienceLevel: z.string().trim().min(1).max(40).default('fresher'),
  questionCount: z.coerce.number().int().min(3).max(15).default(5),
  durationMinutes: z.coerce.number().int().min(5).max(90).default(20),
  companyName: z.string().trim().max(100).optional(),
  jdText: z.string().trim().max(8000).optional(),
  resumeId: objectIdSchema.optional(),
});

export const interviewIdParamSchema = z.object({
  id: objectIdSchema,
});

export const submitAnswerBodySchema = z.object({
  questionId: objectIdSchema,
  answerText: z.string().trim().min(1, 'Answer cannot be empty').max(8000),
});
