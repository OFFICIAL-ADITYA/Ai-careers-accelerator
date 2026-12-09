import { z } from 'zod';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Must be a valid 24-character ObjectId');

export const createConversationBodySchema = z.object({
  title: z.string().trim().min(1).max(120).optional().default('Career Coaching Thread'),
});

export const conversationIdParamSchema = z.object({
  id: objectIdSchema,
});

export const sendMessageBodySchema = z.object({
  content: z.string().trim().min(1, 'Message cannot be empty').max(4000),
});

export const listMessagesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(30),
  before: z.string().datetime({ offset: true }).optional(),
});
