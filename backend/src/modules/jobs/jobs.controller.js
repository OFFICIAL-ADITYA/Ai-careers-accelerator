import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/response.js';

export function createJobsController({ jobsService }) {
  return {
    list: asyncHandler(async (req, res) => {
      const data = await jobsService.listJobs(req.user.id, req.validated?.query || req.query);
      return sendSuccess(res, { data });
    }),

    recommended: asyncHandler(async (req, res) => {
      const data = await jobsService.getRecommendedJobs(
        req.user.id,
        req.validated?.query || req.query,
        { requestId: req.requestId }
      );
      return sendSuccess(res, { data });
    }),

    saved: asyncHandler(async (req, res) => {
      const data = await jobsService.listSavedJobs(req.user.id);
      return sendSuccess(res, { data });
    }),

    getById: asyncHandler(async (req, res) => {
      const data = await jobsService.getJobById(req.user.id, req.params.id, {
        requestId: req.requestId,
      });
      return sendSuccess(res, { data });
    }),

    save: asyncHandler(async (req, res) => {
      const data = await jobsService.saveJob(req.user.id, req.params.id);
      return sendSuccess(res, { message: 'Opportunity bookmarked', data });
    }),

    unsave: asyncHandler(async (req, res) => {
      const data = await jobsService.unsaveJob(req.user.id, req.params.id);
      return sendSuccess(res, { message: 'Bookmark removed', data });
    }),

    sync: asyncHandler(async (req, res) => {
      const data = await jobsService.syncAuthorizedJobs(req.validated?.body || req.body || {});
      return sendSuccess(res, { message: 'Authorized job feed synchronized', data });
    }),
  };
}
