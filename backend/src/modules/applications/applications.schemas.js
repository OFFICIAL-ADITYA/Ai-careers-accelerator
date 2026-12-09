import { z } from 'zod';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Must be a valid 24-character ObjectId');

export const APPLICATION_STATUSES = [
  'saved',
  'applied',
  'interview_scheduled',
  'shortlisted',
  'offer_received',
  'rejected',
  'withdrawn',
];

export const createApplicationBodySchema = z.object({
  jobId: objectIdSchema.optional(),
  companyName: z.string().trim().min(1).max(120),
  roleTitle: z.string().trim().min(1).max(150),
  jobUrl: z.string().trim().max(500).optional(),
  status: z.enum(APPLICATION_STATUSES).default('saved'),
  deadlineAt: z.string().datetime({ offset: true }).optional().nullable(),
  notes: z.string().trim().max(3000).optional(),
});

export const updateApplicationBodySchema = z.object({
  status: z.enum(APPLICATION_STATUSES).optional(),
  notes: z.string().trim().max(3000).optional(),
  deadlineAt: z.string().datetime({ offset: true }).optional().nullable(),
  companyName: z.string().trim().min(1).max(120).optional(),
  roleTitle: z.string().trim().min(1).max(150).optional(),
});

export const applicationIdParamSchema = z.object({
  id: objectIdSchema,
});

export const listApplicationsQuerySchema = z.object({
  status: z.enum(APPLICATION_STATUSES).optional(),
});
