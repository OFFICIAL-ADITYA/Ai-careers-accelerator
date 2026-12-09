import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/response.js';

export function createRoadmapsController({ roadmapsService }) {
  return {
    generate: asyncHandler(async (req, res) => {
      const body = req.validated?.body || req.body || {};
      const data = await roadmapsService.startGeneration(req.user.id, body, {
        requestId: req.requestId,
      });
      return sendSuccess(res, {
        statusCode: 202,
        message: 'Learning roadmap generation queued',
        data,
      });
    }),

    active: asyncHandler(async (req, res) => {
      const data = await roadmapsService.getActiveRoadmap(req.user.id);
      return sendSuccess(res, { data });
    }),

    getById: asyncHandler(async (req, res) => {
      const data = await roadmapsService.getRoadmapById(req.user.id, req.params.id);
      return sendSuccess(res, { data });
    }),

    toggleTask: asyncHandler(async (req, res) => {
      const body = req.validated?.body || req.body;
      const data = await roadmapsService.toggleTask(
        req.user.id,
        req.params.id,
        req.params.taskId,
        body.isCompleted
      );
      return sendSuccess(res, { message: 'Task progress updated', data });
    }),

    recalibrate: asyncHandler(async (req, res) => {
      const data = await roadmapsService.recalibrateRoadmap(req.user.id, req.params.id, {
        requestId: req.requestId,
      });
      return sendSuccess(res, {
        statusCode: 202,
        message: 'Roadmap recalibration queued',
        data,
      });
    }),
  };
}
