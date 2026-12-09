import { Router } from 'express';
import { validate } from '../../middleware/validate.middleware.js';
import {
  createInterviewBodySchema,
  interviewIdParamSchema,
  submitAnswerBodySchema,
} from './interviews.schemas.js';

export function createInterviewsRouter({ controller, authenticate, limiters }) {
  const router = Router();
  router.use(authenticate, limiters.standardApi);

  router.post(
    '/',
    limiters.aiHeavy,
    validate({ body: createInterviewBodySchema }),
    controller.create
  );
  router.get('/', controller.list);
  router.get('/:id', validate({ params: interviewIdParamSchema }), controller.getById);
  router.post(
    '/:id/answer',
    limiters.aiHeavy,
    validate({ params: interviewIdParamSchema, body: submitAnswerBodySchema }),
    controller.submitAnswer
  );
  router.post('/:id/pause', validate({ params: interviewIdParamSchema }), controller.pause);
  router.post('/:id/resume', validate({ params: interviewIdParamSchema }), controller.resume);
  router.post('/:id/complete', validate({ params: interviewIdParamSchema }), controller.complete);

  return router;
}
