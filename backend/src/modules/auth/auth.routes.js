import express from 'express';
import { validate } from '../../middleware/validate.middleware.js';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from './auth.schemas.js';

export function createAuthRouter({ controller, limiters }) {
  const router = express.Router();

  router.post(
    '/register',
    limiters.strictAuth,
    validate({ body: registerSchema }),
    controller.register
  );
  router.post(
    '/verify-email',
    limiters.strictAuth,
    validate({ body: verifyEmailSchema }),
    controller.verifyEmail
  );
  router.post(
    '/resend-verification',
    limiters.sensitiveAuth,
    validate({ body: resendVerificationSchema }),
    controller.resendVerification
  );
  router.post('/login', limiters.strictAuth, validate({ body: loginSchema }), controller.login);
  router.post('/refresh', limiters.refreshAuth, controller.refresh);
  router.post('/logout', limiters.standardApi, controller.logout);
  router.post(
    '/forgot-password',
    limiters.sensitiveAuth,
    validate({ body: forgotPasswordSchema }),
    controller.forgotPassword
  );
  router.post(
    '/reset-password',
    limiters.sensitiveAuth,
    validate({ body: resetPasswordSchema }),
    controller.resetPassword
  );

  return router;
}
