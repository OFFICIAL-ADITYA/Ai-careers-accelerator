import { z } from 'zod';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Must be a valid 24-character ObjectId');

export const listAssessmentsQuerySchema = z.object({
  category: z
    .enum([
      'technical_mcq',
      'aptitude',
      'logical_reasoning',
      'role_specific',
      'topic_quiz',
      'coding_sandbox',
    ])
    .optional(),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
  roleId: objectIdSchema.optional(),
});

export const assessmentIdParamSchema = z.object({
  id: objectIdSchema,
});

export const attemptIdParamSchema = z.object({
  attemptId: objectIdSchema,
});

export const submitAttemptBodySchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().trim().min(1),
        selectedOptionIndex: z.number().int().min(0).max(3).nullable(),
      })
    )
    .default([]),
});
