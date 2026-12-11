import { Router } from 'express';
import { validate } from '../../middleware/validate.middleware.js';
import { jobIdParamSchema, listJobsQuerySchema, syncJobsBodySchema } from './jobs.schemas.js';

export function createJobsRouter({ controller, authenticate, limiters }) {
  const router = Router();
  router.use(authenticate, limiters.standardApi);

  router.get('/', validate({ query: listJobsQuerySchema }), controller.list);
  router.get('/recommended', validate({ query: listJobsQuerySchema }), controller.recommended);
  router.get('/saved', controller.saved);
  router.post('/sync', limiters.aiHeavy, validate({ body: syncJobsBodySchema }), controller.sync);
  router.post('/sync', limiters.aiHeavy, validate({ body: syncJobsBodySchema }), controller.sync);

  router.get('/:id', validate({ params: jobIdParamSchema }), controller.getById);
  router.post('/:id/save', validate({ params: jobIdParamSchema }), controller.save);
  router.delete('/:id/save', validate({ params: jobIdParamSchema }), controller.unsave);

  return router;
}
