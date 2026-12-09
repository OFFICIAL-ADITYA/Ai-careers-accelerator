import { Router } from 'express';
import { validate } from '../../middleware/validate.middleware.js';
import {
  generateRoadmapBodySchema,
  roadmapIdParamSchema,
  toggleTaskBodySchema,
  toggleTaskParamsSchema,
} from './roadmaps.schemas.js';

export function createRoadmapsRouter({ controller, authenticate, limiters }) {
  const router = Router();
  router.use(authenticate, limiters.standardApi);

  router.post(
    '/generate',
    limiters.aiHeavy,
    validate({ body: generateRoadmapBodySchema }),
    controller.generate
  );
  router.get('/active', controller.active);
  router.get('/:id', validate({ params: roadmapIdParamSchema }), controller.getById);
  router.patch(
    '/:id/tasks/:taskId',
    validate({ params: toggleTaskParamsSchema, body: toggleTaskBodySchema }),
    controller.toggleTask
  );
  router.post(
    '/:id/recalibrate',
    limiters.aiHeavy,
    validate({ params: roadmapIdParamSchema }),
    controller.recalibrate
  );

  return router;
}
