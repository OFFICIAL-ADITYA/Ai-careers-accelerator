import mongoose from 'mongoose';
import { z } from 'zod';

const objectIdSchema = z
  .string()
  .trim()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid ObjectId format');

export const onboardingSchema = z.object({
  careerProfileType: z.enum(['student', 'job_seeker', 'professional']),
  primaryTargetRoleId: objectIdSchema,
  experienceLevel: z.enum(['fresher', '0_1_years', '1_3_years', '3_5_years', '5_plus_years']),
  preferredWorkModes: z
    .array(z.enum(['remote', 'hybrid', 'onsite']))
    .max(3)
    .default(['remote']),
  preferredLocations: z.array(z.string().trim().min(1).max(80)).max(10).default([]),
  weeklyLearningHours: z.coerce.number().int().min(1).max(80).default(10),
  aiPersonalizationConsent: z.boolean().default(true),
});

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100).optional(),
    careerProfileType: z.enum(['student', 'job_seeker', 'professional']).optional(),
    primaryTargetRoleId: objectIdSchema.optional(),
    targetRoleIds: z.array(objectIdSchema).max(5).optional(),
    experienceLevel: z
      .enum(['fresher', '0_1_years', '1_3_years', '3_5_years', '5_plus_years'])
      .optional(),
    preferredWorkModes: z
      .array(z.enum(['remote', 'hybrid', 'onsite']))
      .max(3)
      .optional(),
    preferredLocations: z.array(z.string().trim().min(1).max(80)).max(10).optional(),
    weeklyLearningHours: z.coerce.number().int().min(1).max(80).optional(),
    bio: z.string().trim().max(500).optional(),
    aiPersonalizationConsent: z.boolean().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, 'At least one profile field must be provided');

export const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Current password is required'),
  confirmation: z.literal('DELETE', {
    error: 'You must type DELETE to confirm account deletion',
  }),
});

export const notificationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  unreadOnly: z
    .preprocess((val) => val === 'true' || val === true, z.boolean())
    .optional()
    .default(false),
});

export const notificationIdParamSchema = z.object({
  id: objectIdSchema,
});
