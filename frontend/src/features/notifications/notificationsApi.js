import { apiClient } from '../../lib/axios.js';

/**
 * Fetches paginated in-app notifications for the authenticated user.
 * Contract: GET /api/v1/users/me/notifications
 */
export async function fetchNotifications({ page = 1, limit = 20, unreadOnly = false } = {}) {
  const response = await apiClient.get('/users/me/notifications', {
    params: { page, limit, unreadOnly },
  });
  const items = response.data?.data?.items || response.data?.data || [];
  const pagination = response.data?.meta?.pagination || null;
  const unreadCount =
    typeof response.data?.data?.unreadCount === 'number'
      ? response.data.data.unreadCount
      : items.filter((item) => !item.isRead).length;

  return {
    items: Array.isArray(items) ? items : [],
    unreadCount,
    pagination,
  };
}

/**
 * Marks a single notification as read.
 * Contract: PATCH /api/v1/users/me/notifications/:id/read
 */
export async function markNotificationRead(notificationId) {
  const response = await apiClient.patch(`/users/me/notifications/${notificationId}/read`);
  return response.data?.data ?? { _id: notificationId, isRead: true };
}
