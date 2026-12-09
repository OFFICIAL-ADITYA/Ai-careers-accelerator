import { Router } from 'express';
import { requireRole } from '../../middleware/rbac.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import {
  adminAssessmentBodySchema,
  adminCreateJobBodySchema,
  adminDeleteWithReasonSchema,
  adminPaginationQuerySchema,
  adminRoleBodySchema,
  adminSkillBodySchema,
  adminUpdateAssessmentBodySchema,
  adminUpdateFeedbackBodySchema,
  adminUpdateJobBodySchema,
  adminUpdateUserBodySchema,
  idParamSchema,
} from './admin.schemas.js';

export function createAdminRouter({ controller, authenticate, standardLimiter }) {
  const router = Router();
  router.use(authenticate, requireRole('admin'), standardLimiter);

  router.get('/analytics/overview', controller.analyticsOverview);

  router.get('/users', validate({ query: adminPaginationQuerySchema }), controller.listUsers);
  router.patch(
    '/users/:id',
    validate({ params: idParamSchema, body: adminUpdateUserBodySchema }),
    controller.updateUser
  );

  router.post('/jobs', validate({ body: adminCreateJobBodySchema }), controller.createJob);
  router.patch(
    '/jobs/:id',
    validate({ params: idParamSchema, body: adminUpdateJobBodySchema }),
    controller.updateJob
  );
  router.delete(
    '/jobs/:id',
    validate({ params: idParamSchema, body: adminDeleteWithReasonSchema }),
    controller.deleteJob
  );

  router.post('/roles', validate({ body: adminRoleBodySchema }), controller.createRole);
  router.patch(
    '/roles/:id',
    validate({
      params: idParamSchema,
      body: adminRoleBodySchema.partial().required({ reason: true }),
    }),
    controller.updateRole
  );

  router.post('/skills', validate({ body: adminSkillBodySchema }), controller.createSkill);

  router.post(
    '/assessments',
    validate({ body: adminAssessmentBodySchema }),
    controller.createAssessment
  );
  router.patch(
    '/assessments/:id',
    validate({ params: idParamSchema, body: adminUpdateAssessmentBodySchema }),
    controller.updateAssessment
  );

  router.get('/feedback', validate({ query: adminPaginationQuerySchema }), controller.listFeedback);
  router.patch(
    '/feedback/:id',
    validate({ params: idParamSchema, body: adminUpdateFeedbackBodySchema }),
    controller.updateFeedback
  );

  router.get('/ai-usage', validate({ query: adminPaginationQuerySchema }), controller.listAiUsage);
  router.get(
    '/audit-logs',
    validate({ query: adminPaginationQuerySchema }),
    controller.listAuditLogs
  );

  return router;
}
