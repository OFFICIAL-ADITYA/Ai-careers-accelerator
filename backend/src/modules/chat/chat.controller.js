import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/response.js';

export function createChatController({ chatService }) {
  return {
    listConversations: asyncHandler(async (req, res) => {
      const data = await chatService.listConversations(req.user.id);
      return sendSuccess(res, { data });
    }),

    createConversation: asyncHandler(async (req, res) => {
      const body = req.validated?.body || req.body || {};
      const data = await chatService.createConversation(req.user.id, body);
      return sendSuccess(res, { statusCode: 201, message: 'Conversation started', data });
    }),

    listMessages: asyncHandler(async (req, res) => {
      const query = req.validated?.query || req.query;
      const data = await chatService.listMessages(req.user.id, req.params.id, query);
      return sendSuccess(res, { data });
    }),

    sendMessage: asyncHandler(async (req, res) => {
      const body = req.validated?.body || req.body;
      const data = await chatService.sendMessage(req.user.id, req.params.id, body, {
        requestId: req.requestId,
      });
      return sendSuccess(res, { statusCode: 201, data });
    }),
  };
}
