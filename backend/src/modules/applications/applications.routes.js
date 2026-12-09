import { Router } from 'express';
import { validate } from '../../middleware/validate.middleware.js';
import {
  applicationIdParamSchema,
  createApplicationBodySchema,
  listApplicationsQuerySchema,
  updateApplicationBodySchema,
} from './applications.schemas.js';

export function createApplicationsRouter({ controller, authenticate, standardLimiter }) {
  const router = Router();
  router.use(authenticate, standardLimiter);

  router.get('/', validate({ query: listApplicationsQuerySchema }), controller.list);
  router.post('/', validate({ body: createApplicationBodySchema }), controller.create);
  router.patch(
    '/:id',
    validate({ params: applicationIdParamSchema, body: updateApplicationBodySchema }),
    controller.update
  );
  router.delete('/:id', validate({ params: applicationIdParamSchema }), controller.remove);

  return router;
}
