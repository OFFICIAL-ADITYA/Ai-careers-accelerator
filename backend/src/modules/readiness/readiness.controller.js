import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/response.js';
import {
  getReadinessHistory,
  getReadinessSummary,
  recalculateCareerReadiness,
} from './readiness.service.js';

export function createReadinessController() {
  return {
    getCurrent: asyncHandler(async (req, res) => {
      const data = await getReadinessSummary(req.user.id);
      return sendSuccess(res, { data });
    }),

    getHistory: asyncHandler(async (req, res) => {
      const data = await getReadinessHistory(req.user.id, req.query.limit);
      return sendSuccess(res, { data });
    }),

    recalculate: asyncHandler(async (req, res) => {
      await recalculateCareerReadiness(req.user.id, 'manual_recalc');
      const data = await getReadinessSummary(req.user.id);
      return sendSuccess(res, { message: 'Career Readiness Score recalculated', data });
    }),
  };
}
