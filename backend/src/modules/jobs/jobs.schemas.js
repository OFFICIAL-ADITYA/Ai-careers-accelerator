import { z } from 'zod';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Must be a valid 24-character ObjectId');

export const listJobsQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  type: z.enum(['internship', 'full_time']).optional(),
  opportunityType: z.enum(['internship', 'full_time']).optional(),
  workMode: z.enum(['remote', 'hybrid', 'onsite']).optional(),
  location: z.string().trim().max(80).optional(),
  experienceLevel: z.enum(['fresher', '0_1_years', '1_3_years', '3_plus_years']).optional(),
  minCompensation: z.coerce.number().min(0).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const jobIdParamSchema = z.object({
  id: objectIdSchema,
});
