import express from 'express';
import { validate } from '../../middleware/validate.middleware.js';
import {
  deleteAccountSchema,
  notificationIdParamSchema,
  notificationsQuerySchema,
  onboardingSchema,
  updateProfileSchema,
} from './users.schemas.js';

export function createUsersRouter({ controller, authenticate, standardLimiter }) {
  const router = express.Router();

  router.use(authenticate, standardLimiter);

  router.get('/me', controller.getMe);
  router.get('/me/dashboard', controller.getDashboard);
  router.put('/me/onboarding', validate({ body: onboardingSchema }), controller.completeOnboarding);
  router.patch('/me/profile', validate({ body: updateProfileSchema }), controller.updateProfile);
  router.get('/me/export', controller.exportData);
  router.delete('/me', validate({ body: deleteAccountSchema }), controller.deleteAccount);

  router.get(
    '/me/notifications',
    validate({ query: notificationsQuerySchema }),
    controller.listNotifications
  );
  router.patch(
    '/me/notifications/:id/read',
    validate({ params: notificationIdParamSchema }),
    controller.markNotificationRead
  );

  return router;
}
