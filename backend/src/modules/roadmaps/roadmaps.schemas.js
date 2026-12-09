import { z } from 'zod';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Must be a valid 24-character ObjectId');

export const generateRoadmapBodySchema = z.object({
  careerRoleId: objectIdSchema.optional(),
  durationDays: z.coerce
    .number()
    .int()
    .refine((v) => v === 30 || v === 60 || v === 90, 'Duration must be 30, 60, or 90 days')
    .default(30),
  weeklyHoursBudget: z.coerce.number().int().min(1).max(80).default(10),
});

export const roadmapIdParamSchema = z.object({
  id: objectIdSchema,
});

export const toggleTaskParamsSchema = z.object({
  id: objectIdSchema,
  taskId: objectIdSchema,
});

export const toggleTaskBodySchema = z.object({
  isCompleted: z.boolean(),
});
