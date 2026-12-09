import { useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { ErrorState } from '../../components/common/ErrorState.jsx';
import { SkeletonCard } from '../../components/common/SkeletonCard.jsx';
import { Badge } from '../../components/ui/badge.jsx';
import { Button } from '../../components/ui/button.jsx';
import { Card, CardContent } from '../../components/ui/card.jsx';
import { formatShortDate } from '../../lib/utils.js';
import { useMarkNotificationReadMutation, useNotificationsQuery } from './useNotifications.js';

export function NotificationsPage() {
  const navigate = useNavigate();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, refetch } = useNotificationsQuery({
    page,
    limit: 15,
    unreadOnly,
  });
  const markReadMutation = useMarkNotificationReadMutation();

  const items = data?.items ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Notifications
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Updates from async resume analyses, roadmap generation, and application deadlines.
          </p>
        </div>

        <div className="flex items-center gap-2" role="group" aria-label="Filter notifications">
          <Button
            variant={!unreadOnly ? 'primary' : 'outline'}
            size="sm"
            onClick={() => {
              setUnreadOnly(false);
              setPage(1);
            }}
          >
            All
          </Button>
          <Button
            variant={unreadOnly ? 'primary' : 'outline'}
            size="sm"
            onClick={() => {
              setUnreadOnly(true);
              setPage(1);
            }}
          >
            Unread
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
        </div>
      ) : isError ? (
        <ErrorState
          title="Unable to load notifications"
          message="There was a problem retrieving your notifications."
          onRetry={refetch}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={unreadOnly ? 'No unread notifications' : 'No notifications yet'}
          description="Completed resume analyses, personalized roadmaps, and upcoming deadlines will appear here."
          actionLabel={unreadOnly ? 'Show all notifications' : undefined}
          onAction={unreadOnly ? () => setUnreadOnly(false) : undefined}
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const id = item._id || item.id;
            return (
              <Card key={id}>
                <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                        {item.title}
                      </h2>
                      {!item.isRead ? <Badge variant="accent">Unread</Badge> : null}
                    </div>
                    <p className="text-sm text-[var(--text-secondary)]">{item.message}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {formatShortDate(item.createdAt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {item.actionUrl ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          if (!item.isRead && id) markReadMutation.mutate(id);
                          navigate(item.actionUrl);
                        }}
                      >
                        Open
                      </Button>
                    ) : null}
                    {!item.isRead ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => markReadMutation.mutate(id)}
                        disabled={markReadMutation.isPending}
                      >
                        <CheckCheck className="h-4 w-4" aria-hidden="true" />
                        Mark read
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}

          {pagination && pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between pt-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span className="font-mono tabular-nums text-xs text-[var(--text-secondary)]">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={!pagination.hasNextPage}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

export default NotificationsPage;
