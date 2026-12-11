import { Bell, Check, Clock, FileCheck2, Info, Map } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/button.jsx';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu.jsx';
import { formatShortDate } from '../../lib/utils.js';
import { useMarkNotificationReadMutation, useNotificationsQuery } from './useNotifications.js';

function getNotificationIcon(type) {
  switch (type) {
    case 'analysis_ready':
      return FileCheck2;
    case 'roadmap_ready':
      return Map;
    case 'deadline_reminder':
      return Clock;
    default:
      return Info;
  }
}

export function NotificationBell({ enabled = true }) {
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch } = useNotificationsQuery({
    page: 1,
    limit: 6,
    enabled,
  });
  const markReadMutation = useMarkNotificationReadMutation();

  const items = data?.items ?? [];
  const unreadCount = data?.unreadCount ?? 0;

  const handleNotificationClick = (item) => {
    const id = item._id || item.id;
    if (!item.isRead && id) {
      markReadMutation.mutate(id);
    }
    if (item.actionUrl) {
      navigate(item.actionUrl);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-5 w-5" aria-hidden="true" />
          <span className="sr-only">Notifications</span>
          {unreadCount > 0 ? (
            <>
              <span
                data-testid="notification-unread-badge"
                className="font-mono tabular-nums absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--primary)] px-1 text-[10px] font-semibold text-[var(--primary-foreground)]"
              >
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
              <span className="sr-only"> unread</span>
            </>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <div className="flex items-center justify-between px-2.5 py-1.5">
          <DropdownMenuLabel className="p-0 text-xs font-semibold text-[var(--text-primary)]">
            Notifications
          </DropdownMenuLabel>
          <span className="text-xs text-[var(--text-secondary)]">{unreadCount} unread</span>
        </div>
        <DropdownMenuSeparator />

        {isLoading ? (
          <div className="px-3 py-4 text-xs text-[var(--text-secondary)]">
            Loading notifications...
          </div>
        ) : isError ? (
          <div className="px-3 py-4 text-center text-xs text-[var(--text-secondary)]">
            <p>Could not load notifications.</p>
            <Button variant="ghost" size="sm" className="mt-1" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="px-3 py-5 text-center text-xs text-[var(--text-secondary)]">
            You are all caught up. No notifications yet.
          </div>
        ) : (
          <div className="max-h-72 overflow-y-auto">
            {items.map((item) => {
              const id = item._id || item.id;
              const Icon = getNotificationIcon(item.type);
              return (
                <DropdownMenuItem
                  key={id}
                  onSelect={() => handleNotificationClick(item)}
                  className="flex items-start gap-2.5 py-2.5"
                >
                  <Icon
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                        {item.title}
                      </p>
                      {!item.isRead ? (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full bg-[var(--primary)]"
                          aria-label="Unread"
                        />
                      ) : (
                        <Check
                          className="h-3 w-3 shrink-0 text-[var(--text-muted)]"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs text-[var(--text-secondary)]">
                      {item.message}
                    </p>
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                      {formatShortDate(item.createdAt)}
                    </p>
                  </div>
                </DropdownMenuItem>
              );
            })}
          </div>
        )}

        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => navigate('/notifications')}
          className="justify-center text-xs font-medium text-[var(--primary)]"
        >
          View all notifications
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
