import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/response.js';
import { REFRESH_COOKIE_NAME, buildRefreshCookieOptions } from '../auth/token.service.js';
import { getUserDashboardOverview } from './dashboard.service.js';

export function createUsersController({ usersService, config }) {
  const cookieOptions = buildRefreshCookieOptions(config);

  return {
    getMe: asyncHandler(async (req, res) => {
      const data = await usersService.getMe(req.user.id);
      return sendSuccess(res, { data });
    }),

    getDashboard: asyncHandler(async (req, res) => {
      const data = await getUserDashboardOverview(req.user.id);
      return sendSuccess(res, { data });
    }),

    completeOnboarding: asyncHandler(async (req, res) => {
      const data = await usersService.completeOnboarding(req.user.id, req.body);
      return sendSuccess(res, {
        message: 'Onboarding completed successfully.',
        data,
      });
    }),

    updateProfile: asyncHandler(async (req, res) => {
      const data = await usersService.updateProfile(req.user.id, req.body);
      return sendSuccess(res, {
        message: 'Profile updated successfully.',
        data,
      });
    }),

    exportData: asyncHandler(async (req, res) => {
      const exportPayload = await usersService.exportUserData(req.user.id);
      res.setHeader('Content-Disposition', 'attachment; filename="careerpilot-data-export.json"');
      return sendSuccess(res, { data: exportPayload });
    }),

    deleteAccount: asyncHandler(async (req, res) => {
      const data = await usersService.deleteAccount(req.user.id, {
        password: req.body.password,
        requestId: req.id,
      });
      res.clearCookie(REFRESH_COOKIE_NAME, {
        httpOnly: true,
        secure: cookieOptions.secure,
        sameSite: cookieOptions.sameSite,
        path: cookieOptions.path,
      });
      return sendSuccess(res, {
        message: 'Your account and personal records have been permanently deleted.',
        data,
      });
    }),

    listNotifications: asyncHandler(async (req, res) => {
      const query = req.validatedQuery || { page: 1, limit: 20, unreadOnly: false };
      const result = await usersService.listNotifications(req.user.id, query);
      return sendSuccess(res, {
        data: { items: result.items, unreadCount: result.unreadCount },
        meta: { pagination: result.pagination },
      });
    }),

    markNotificationRead: asyncHandler(async (req, res) => {
      const notification = await usersService.markNotificationRead(req.user.id, req.params.id);
      return sendSuccess(res, { data: notification });
    }),

    listActiveRoles: asyncHandler(async (_req, res) => {
      const roles = await usersService.listActiveRoles();
      return sendSuccess(res, { data: roles });
    }),
  };
}
