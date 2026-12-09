import { Router } from 'express';
import { createResumeUploadMiddleware } from '../../middleware/upload.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import {
  compareResumesQuerySchema,
  reanalyzeBodySchema,
  resumeIdParamSchema,
  uploadResumeBodySchema,
} from './resumes.schemas.js';

export function createResumesRouter({ controller, authenticate, limiters, maxFileSizeMb = 5 }) {
  const router = Router();
  const upload = createResumeUploadMiddleware(maxFileSizeMb);

  router.use(authenticate, limiters.standardApi);

  router.post(
    '/upload',
    limiters.aiHeavy,
    upload.singleFile,
    upload.validateUploadedMagicBytes,
    validate({ body: uploadResumeBodySchema }),
    controller.upload
  );

  router.get('/', controller.list);

  // IMPORTANT: /compare must be registered before /:id so Express never parses "compare" as :id
  router.get('/compare', validate({ query: compareResumesQuerySchema }), controller.compare);

  router.get('/:id', validate({ params: resumeIdParamSchema }), controller.getById);
  router.post(
    '/:id/analyze',
    limiters.aiHeavy,
    validate({ params: resumeIdParamSchema, body: reanalyzeBodySchema }),
    controller.reanalyze
  );
  router.get('/:id/analysis', validate({ params: resumeIdParamSchema }), controller.getAnalysis);
  router.delete('/:id', validate({ params: resumeIdParamSchema }), controller.remove);

  return router;
}
