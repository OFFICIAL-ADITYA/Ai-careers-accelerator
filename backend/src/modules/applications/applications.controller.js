import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/response.js';

export function createApplicationsController({ applicationsService }) {
  return {
    list: asyncHandler(async (req, res) => {
      const query = req.validated?.query || req.query;
      const data = await applicationsService.listApplications(req.user.id, query);
      return sendSuccess(res, { data });
    }),

    create: asyncHandler(async (req, res) => {
      const body = req.validated?.body || req.body;
      const data = await applicationsService.createApplication(req.user.id, body);
      return sendSuccess(res, { statusCode: 201, message: 'Application added', data });
    }),

    update: asyncHandler(async (req, res) => {
      const body = req.validated?.body || req.body;
      const data = await applicationsService.updateApplication(req.user.id, req.params.id, body);
      return sendSuccess(res, { message: 'Application updated', data });
    }),

    remove: asyncHandler(async (req, res) => {
      const data = await applicationsService.deleteApplication(req.user.id, req.params.id);
      return sendSuccess(res, { message: 'Application deleted', data });
    }),
  };
}
