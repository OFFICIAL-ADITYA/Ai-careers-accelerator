import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/response.js';

export function createAdminController({ adminService }) {
  return {
    analyticsOverview: asyncHandler(async (_req, res) => {
      const data = await adminService.getOverviewAnalytics();
      return sendSuccess(res, { data });
    }),

    listUsers: asyncHandler(async (req, res) => {
      const query = req.validated?.query || req.query;
      const data = await adminService.listUsers(query);
      return sendSuccess(res, { data });
    }),

    updateUser: asyncHandler(async (req, res) => {
      const body = req.validated?.body || req.body;
      const data = await adminService.updateUser(req.user, req.params.id, body, req.requestId);
      return sendSuccess(res, { message: 'User updated and audited', data });
    }),

    createJob: asyncHandler(async (req, res) => {
      const body = req.validated?.body || req.body;
      const data = await adminService.createJob(req.user, body, req.requestId);
      return sendSuccess(res, { statusCode: 201, message: 'Job listing created', data });
    }),

    updateJob: asyncHandler(async (req, res) => {
      const body = req.validated?.body || req.body;
      const data = await adminService.updateJob(req.user, req.params.id, body, req.requestId);
      return sendSuccess(res, { message: 'Job updated and audited', data });
    }),

    deleteJob: asyncHandler(async (req, res) => {
      const body = req.validated?.body || req.body;
      const data = await adminService.deleteJob(
        req.user,
        req.params.id,
        body.reason,
        req.requestId
      );
      return sendSuccess(res, { message: 'Job archived and audited', data });
    }),

    createRole: asyncHandler(async (req, res) => {
      const body = req.validated?.body || req.body;
      const data = await adminService.createRole(req.user, body, req.requestId);
      return sendSuccess(res, { statusCode: 201, message: 'Career role created', data });
    }),

    updateRole: asyncHandler(async (req, res) => {
      const body = req.validated?.body || req.body;
      const data = await adminService.updateRole(req.user, req.params.id, body, req.requestId);
      return sendSuccess(res, { message: 'Career role updated', data });
    }),

    createSkill: asyncHandler(async (req, res) => {
      const body = req.validated?.body || req.body;
      const data = await adminService.createSkill(req.user, body, req.requestId);
      return sendSuccess(res, { statusCode: 201, message: 'Canonical skill created', data });
    }),

    createAssessment: asyncHandler(async (req, res) => {
      const body = req.validated?.body || req.body;
      const data = await adminService.createAssessment(req.user, body, req.requestId);
      return sendSuccess(res, { statusCode: 201, message: 'Assessment created', data });
    }),

    updateAssessment: asyncHandler(async (req, res) => {
      const body = req.validated?.body || req.body;
      const data = await adminService.updateAssessment(
        req.user,
        req.params.id,
        body,
        req.requestId
      );
      return sendSuccess(res, { message: 'Assessment updated and audited', data });
    }),

    listFeedback: asyncHandler(async (req, res) => {
      const query = req.validated?.query || req.query;
      const data = await adminService.listFeedback(query);
      return sendSuccess(res, { data });
    }),

    updateFeedback: asyncHandler(async (req, res) => {
      const body = req.validated?.body || req.body;
      const data = await adminService.updateFeedback(req.user, req.params.id, body, req.requestId);
      return sendSuccess(res, { message: 'Feedback status updated', data });
    }),

    listAiUsage: asyncHandler(async (req, res) => {
      const query = req.validated?.query || req.query;
      const data = await adminService.listAiUsage(query);
      return sendSuccess(res, { data });
    }),

    listAuditLogs: asyncHandler(async (req, res) => {
      const query = req.validated?.query || req.query;
      const data = await adminService.listAuditLogs(query);
      return sendSuccess(res, { data });
    }),
  };
}
