import { Router } from 'express';
import { validate } from '../../middleware/validate.middleware.js';
import {
  assessmentIdParamSchema,
  attemptIdParamSchema,
  listAssessmentsQuerySchema,
  submitAttemptBodySchema,
} from './assessments.schemas.js';

export function createAssessmentsRouter({ controller, authenticate, limiters }) {
  const router = Router();
  router.use(authenticate, limiters.standardApi);

  router.get('/', validate({ query: listAssessmentsQuerySchema }), controller.list);
  router.get('/attempts/history', controller.history);
  router.get('/attempts/:attemptId', validate({ params: attemptIdParamSchema }), controller.detail);
  router.post(
    '/attempts/:attemptId/submit',
    validate({ params: attemptIdParamSchema, body: submitAttemptBodySchema }),
    controller.submit
  );
  router.post('/:id/start', validate({ params: assessmentIdParamSchema }), controller.start);

  return router;
}
