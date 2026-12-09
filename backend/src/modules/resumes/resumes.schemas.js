import { z } from 'zod';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Must be a valid 24-character ObjectId');

export const uploadResumeBodySchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  jobDescriptionText: z.string().trim().max(15000).optional(),
  targetRoleId: objectIdSchema.optional(),
});

export const reanalyzeBodySchema = z.object({
  jobDescriptionText: z.string().trim().max(15000).optional(),
  targetRoleId: objectIdSchema.optional(),
});

export const resumeIdParamSchema = z.object({
  id: objectIdSchema,
});

export const compareResumesQuerySchema = z.object({
  baseId: objectIdSchema,
  targetId: objectIdSchema,
});
