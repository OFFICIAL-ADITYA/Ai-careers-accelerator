import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/response.js';

export function createInterviewsController({ interviewsService }) {
  return {
    create: asyncHandler(async (req, res) => {
      const body = req.validated?.body || req.body;
      const data = await interviewsService.createSession(req.user.id, body, {
        requestId: req.requestId,
      });
      return sendSuccess(res, {
        statusCode: 201,
        message: 'Mock interview session started',
        data,
      });
    }),

    list: asyncHandler(async (req, res) => {
      const data = await interviewsService.listSessions(req.user.id);
      return sendSuccess(res, { data });
    }),

    getById: asyncHandler(async (req, res) => {
      const data = await interviewsService.getSessionDetail(req.user.id, req.params.id);
      return sendSuccess(res, { data });
    }),

    submitAnswer: asyncHandler(async (req, res) => {
      const body = req.validated?.body || req.body;
      const data = await interviewsService.submitAnswer(req.user.id, req.params.id, body, {
        requestId: req.requestId,
      });
      return sendSuccess(res, { data });
    }),

    pause: asyncHandler(async (req, res) => {
      const data = await interviewsService.pauseSession(req.user.id, req.params.id);
      return sendSuccess(res, { message: 'Interview session paused', data });
    }),

    resume: asyncHandler(async (req, res) => {
      const data = await interviewsService.resumeSession(req.user.id, req.params.id);
      return sendSuccess(res, { message: 'Interview session resumed', data });
    }),

    complete: asyncHandler(async (req, res) => {
      const data = await interviewsService.completeSession(req.user.id, req.params.id);
      return sendSuccess(res, { message: 'Interview completed', data });
    }),
  };
}
