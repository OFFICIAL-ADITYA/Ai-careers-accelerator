import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchNotifications, markNotificationRead } from './notificationsApi.js';

export const NOTIFICATIONS_QUERY_KEY = ['notifications'];

export function useNotificationsQuery({
  page = 1,
  limit = 10,
  unreadOnly = false,
  enabled = true,
} = {}) {
  return useQuery({
    queryKey: [...NOTIFICATIONS_QUERY_KEY, { page, limit, unreadOnly }],
    queryFn: () => fetchNotifications({ page, limit, unreadOnly }),
    enabled,
  });
}

export function useMarkNotificationReadMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: markNotificationRead,
    onMutate: async (notificationId) => {
      await queryClient.cancelQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
      const previousQueries = queryClient.getQueriesData({ queryKey: NOTIFICATIONS_QUERY_KEY });

      queryClient.setQueriesData({ queryKey: NOTIFICATIONS_QUERY_KEY }, (old) => {
        if (!old || !Array.isArray(old.items)) return old;
        let decremented = false;
        const nextItems = old.items.map((item) => {
          const itemId = item._id || item.id;
          if (itemId === notificationId && !item.isRead) {
            decremented = true;
            return { ...item, isRead: true, readAt: new Date().toISOString() };
          }
          return item;
        });

        return {
          ...old,
          items: nextItems,
          unreadCount: decremented ? Math.max(0, (old.unreadCount ?? 0) - 1) : old.unreadCount,
        };
      });

      return { previousQueries };
    },
    onError: (_error, _notificationId, context) => {
      if (context?.previousQueries) {
        for (const [key, data] of context.previousQueries) {
          queryClient.setQueryData(key, data);
        }
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
    },
  });
}
