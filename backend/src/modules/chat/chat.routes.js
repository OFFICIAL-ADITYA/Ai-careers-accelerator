import { Router } from 'express';
import { validate } from '../../middleware/validate.middleware.js';
import {
  conversationIdParamSchema,
  createConversationBodySchema,
  listMessagesQuerySchema,
  sendMessageBodySchema,
} from './chat.schemas.js';

export function createChatRouter({ controller, authenticate, limiters }) {
  const router = Router();
  router.use(authenticate, limiters.standardApi);

  router.get('/conversations', controller.listConversations);
  router.post(
    '/conversations',
    validate({ body: createConversationBodySchema }),
    controller.createConversation
  );
  router.get(
    '/conversations/:id/messages',
    validate({ params: conversationIdParamSchema, query: listMessagesQuerySchema }),
    controller.listMessages
  );
  router.post(
    '/conversations/:id/messages',
    limiters.aiHeavy,
    validate({ params: conversationIdParamSchema, body: sendMessageBodySchema }),
    controller.sendMessage
  );

  return router;
}
