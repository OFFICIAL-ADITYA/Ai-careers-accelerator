import { Router } from 'express';
import { validate } from '../../middleware/validate.middleware.js';
import { createFeedbackBodySchema } from './feedback.schemas.js';

export function createFeedbackRouter({ controller, authenticate, standardLimiter }) {
  const router = Router();
  router.use(authenticate, standardLimiter);

  router.post('/', validate({ body: createFeedbackBodySchema }), controller.create);
  router.get('/mine', controller.mine);

  return router;
}
