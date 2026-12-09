import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/response.js';

export function createSkillsController({ skillsService }) {
  return {
    listSkills: asyncHandler(async (req, res) => {
      const query = req.validated?.query || req.query;
      const data = await skillsService.listCanonicalSkills(query);
      return sendSuccess(res, { data });
    }),

    listRoles: asyncHandler(async (req, res) => {
      const query = req.validated?.query || req.query;
      const data = await skillsService.listCareerRoles(query);
      return sendSuccess(res, { data });
    }),

    getMySkills: asyncHandler(async (req, res) => {
      const data = await skillsService.getMySkills(req.user.id);
      return sendSuccess(res, { data });
    }),

    upsertMySkill: asyncHandler(async (req, res) => {
      const body = req.validated?.body || req.body;
      const data = await skillsService.upsertMySkill(req.user.id, body);
      return sendSuccess(res, { message: 'Skill saved', data });
    }),

    deleteMySkill: asyncHandler(async (req, res) => {
      const data = await skillsService.deleteMySkill(req.user.id, req.params.skillId);
      return sendSuccess(res, { message: 'Skill removed', data });
    }),

    runGapAnalysis: asyncHandler(async (req, res) => {
      const body = req.validated?.body || req.body;
      const data = await skillsService.runGapAnalysis(req.user.id, body.careerRoleId, {
        requestId: req.requestId,
      });
      return sendSuccess(res, { message: 'Skill gap analysis completed', data });
    }),

    getGapAnalysis: asyncHandler(async (req, res) => {
      const data = await skillsService.getGapAnalysisByRole(req.user.id, req.params.roleId, {
        requestId: req.requestId,
      });
      return sendSuccess(res, { data });
    }),
  };
}
