import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/response.js';
import { REFRESH_COOKIE_NAME, buildRefreshCookieOptions } from './token.service.js';

export function createAuthController({ authService, config }) {
  const cookieOptions = buildRefreshCookieOptions(config);

  return {
    register: asyncHandler(async (req, res) => {
      const result = await authService.register(req.body);
      return sendSuccess(res, {
        statusCode: 201,
        message: 'Account created. Please verify your email address.',
        data: result,
      });
    }),

    verifyEmail: asyncHandler(async (req, res) => {
      const result = await authService.verifyEmail(req.body);
      return sendSuccess(res, {
        message: 'Email address verified successfully.',
        data: result,
      });
    }),

    resendVerification: asyncHandler(async (req, res) => {
      const result = await authService.resendVerification(req.body);
      return sendSuccess(res, {
        message: 'If an unverified account exists, a verification link has been sent.',
        data: result,
      });
    }),

    login: asyncHandler(async (req, res) => {
      const result = await authService.login({
        ...req.body,
        userAgent: req.get('user-agent'),
        ipAddress: req.ip,
      });

      res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, cookieOptions);
      return sendSuccess(res, {
        message: 'Signed in successfully.',
        data: {
          accessToken: result.accessToken,
          user: result.user,
        },
      });
    }),

    refresh: asyncHandler(async (req, res) => {
      const incomingToken = req.cookies?.[REFRESH_COOKIE_NAME];
      const result = await authService.refreshSession({
        refreshToken: incomingToken,
        userAgent: req.get('user-agent'),
        ipAddress: req.ip,
      });

      res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, cookieOptions);
      return sendSuccess(res, {
        data: {
          accessToken: result.accessToken,
          user: result.user,
        },
      });
    }),

    logout: asyncHandler(async (req, res) => {
      const incomingToken = req.cookies?.[REFRESH_COOKIE_NAME];
      await authService.logout({ refreshToken: incomingToken });
      res.clearCookie(REFRESH_COOKIE_NAME, {
        httpOnly: true,
        secure: cookieOptions.secure,
        sameSite: cookieOptions.sameSite,
        path: cookieOptions.path,
      });
      return sendSuccess(res, {
        message: 'Signed out successfully.',
        data: { loggedOut: true },
      });
    }),

    forgotPassword: asyncHandler(async (req, res) => {
      const result = await authService.forgotPassword(req.body);
      return sendSuccess(res, {
        message: 'If an account exists for that email, a password reset link has been sent.',
        data: result,
      });
    }),

    resetPassword: asyncHandler(async (req, res) => {
      const result = await authService.resetPassword(req.body);
      res.clearCookie(REFRESH_COOKIE_NAME, {
        httpOnly: true,
        secure: cookieOptions.secure,
        sameSite: cookieOptions.sameSite,
        path: cookieOptions.path,
      });
      return sendSuccess(res, {
        message: 'Password reset successfully. Please sign in again.',
        data: result,
      });
    }),
  };
}
