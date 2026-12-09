import { Router } from 'express';
import { validate } from '../../middleware/validate.middleware.js';
import {
  gapAnalysisBodySchema,
  listRolesQuerySchema,
  listSkillsQuerySchema,
  roleIdParamSchema,
  skillIdParamSchema,
  upsertMySkillBodySchema,
} from './skills.schemas.js';

export function createSkillsRouter({ controller, authenticate, limiters }) {
  const router = Router();

  router.use(authenticate, limiters.standardApi);

  router.get('/', validate({ query: listSkillsQuerySchema }), controller.listSkills);
  router.get('/roles', validate({ query: listRolesQuerySchema }), controller.listRoles);
  router.get('/my-skills', controller.getMySkills);
  router.post('/my-skills', validate({ body: upsertMySkillBodySchema }), controller.upsertMySkill);
  router.delete(
    '/my-skills/:skillId',
    validate({ params: skillIdParamSchema }),
    controller.deleteMySkill
  );
  router.post(
    '/gap-analysis',
    limiters.aiHeavy,
    validate({ body: gapAnalysisBodySchema }),
    controller.runGapAnalysis
  );
  router.get(
    '/gap-analysis/:roleId',
    validate({ params: roleIdParamSchema }),
    controller.getGapAnalysis
  );

  return router;
}
