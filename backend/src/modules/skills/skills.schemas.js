import { z } from 'zod';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Must be a valid 24-character ObjectId');

export const listSkillsQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  category: z
    .enum([
      'language',
      'framework',
      'database',
      'cloud_devops',
      'ml_ai',
      'cs_fundamentals',
      'tool',
      'soft_skill',
    ])
    .optional(),
  limit: z.coerce.number().int().min(1).max(200).optional().default(150),
});

export const listRolesQuerySchema = z.object({
  category: z
    .enum(['software_engineering', 'data_ai', 'cloud_devops', 'product_design'])
    .optional(),
});

export const upsertMySkillBodySchema = z.object({
  skillId: objectIdSchema,
  proficiencyLevel: z.number().int().min(1).max(5),
});

export const skillIdParamSchema = z.object({
  skillId: objectIdSchema,
});

export const roleIdParamSchema = z.object({
  roleId: objectIdSchema,
});

export const gapAnalysisBodySchema = z.object({
  careerRoleId: objectIdSchema,
});
