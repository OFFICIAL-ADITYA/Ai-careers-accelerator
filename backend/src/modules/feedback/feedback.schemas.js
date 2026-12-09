import { z } from 'zod';

export const createFeedbackBodySchema = z.object({
  category: z.enum(['bug', 'ai_quality', 'feature_request', 'other']),
  module: z.string().trim().max(80).optional(),
  subject: z.string().trim().min(3).max(150),
  message: z.string().trim().min(5).max(2000),
});
