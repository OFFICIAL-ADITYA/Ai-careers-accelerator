import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/response.js';

export function createResumesController({ resumesService }) {
  return {
    upload: asyncHandler(async (req, res) => {
      const result = await resumesService.uploadResume({
        userId: req.user.id,
        file: req.file,
        body: req.validated?.body || req.body || {},
        idempotencyKey: req.headers['idempotency-key'],
        requestId: req.requestId,
      });
      return sendSuccess(res, {
        statusCode: 202,
        message: 'Resume uploaded; ATS analysis in progress',
        data: result,
      });
    }),

    list: asyncHandler(async (req, res) => {
      const data = await resumesService.listResumes(req.user.id);
      return sendSuccess(res, { data });
    }),

    compare: asyncHandler(async (req, res) => {
      const query = req.validated?.query || req.query;
      const data = await resumesService.compareResumes(req.user.id, query);
      return sendSuccess(res, { data });
    }),

    getById: asyncHandler(async (req, res) => {
      const data = await resumesService.getResumeDetail(req.user.id, req.params.id);
      return sendSuccess(res, { data });
    }),

    reanalyze: asyncHandler(async (req, res) => {
      const data = await resumesService.reanalyzeResume({
        userId: req.user.id,
        resumeId: req.params.id,
        body: req.validated?.body || req.body || {},
        requestId: req.requestId,
      });
      return sendSuccess(res, {
        statusCode: 202,
        message: 'Resume re-analysis queued',
        data,
      });
    }),

    getAnalysis: asyncHandler(async (req, res) => {
      const data = await resumesService.getLatestAnalysis(req.user.id, req.params.id);
      return sendSuccess(res, { data });
    }),

    remove: asyncHandler(async (req, res) => {
      const data = await resumesService.deleteResume(req.user.id, req.params.id);
      return sendSuccess(res, { message: 'Resume deleted', data });
    }),
  };
}
