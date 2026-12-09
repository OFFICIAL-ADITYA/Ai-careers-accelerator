import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/response.js';

export function createAssessmentsController({ assessmentsService }) {
  return {
    list: asyncHandler(async (req, res) => {
      const data = await assessmentsService.listPublished(req.validated?.query || req.query);
      return sendSuccess(res, { data });
    }),

    start: asyncHandler(async (req, res) => {
      const data = await assessmentsService.startAttempt(req.user.id, req.params.id);
      return sendSuccess(res, {
        statusCode: 201,
        message: 'Assessment attempt started',
        data,
      });
    }),

    submit: asyncHandler(async (req, res) => {
      const body = req.validated?.body || req.body;
      const data = await assessmentsService.submitAttempt(req.user.id, req.params.attemptId, body, {
        requestId: req.requestId,
      });
      return sendSuccess(res, { message: 'Assessment graded', data });
    }),

    history: asyncHandler(async (req, res) => {
      const data = await assessmentsService.getAttemptHistory(req.user.id);
      return sendSuccess(res, { data });
    }),

    detail: asyncHandler(async (req, res) => {
      const data = await assessmentsService.getAttemptDetail(req.user.id, req.params.attemptId);
      return sendSuccess(res, { data });
    }),
  };
}
