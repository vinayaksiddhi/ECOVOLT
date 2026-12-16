import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BellRing,
  CheckCheck,
  CheckCircle2,
  Info,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { formatDisplayDateTime } from '../../components/citizen/requestUtils';
import { getNotificationTargetRoute } from '../../components/notifications/notificationUtils';
import { Badge, Button, Card, EmptyState, Skeleton, useToast } from '../../components/ui';
import { useAuth } from '../../context/useAuth';
import {
  fetchNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '../../lib/api';
import type { NotificationItem, NotificationType } from '../../types/notification';

function getNotificationIcon(type: NotificationType, isRead: boolean) {
  const toneClass = isRead ? 'text-charcoal-500' : 'text-forest-900';
  switch (type) {
    case 'PARTNER_VERIFICATION':
      return <ShieldCheck className={`h-5 w-5 ${toneClass}`} />;
    case 'SYSTEM':
      return <Info className={`h-5 w-5 ${toneClass}`} />;
    case 'REQUEST_UPDATE':
    default:
      return isRead ? (
        <Bell className={`h-5 w-5 ${toneClass}`} />
      ) : (
        <BellRing className={`h-5 w-5 ${toneClass}`} />
      );
  }
}

export function NotificationsPage() {
  const { accessToken, user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);

  const notificationsQuery = useQuery({
    queryKey: ['notifications', page, unreadOnly],
    queryFn: () => fetchNotifications(accessToken!, { page, limit: 15, unreadOnly }),
    enabled: Boolean(accessToken),
  });

  const invalidateNotificationCaches = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['notifications'] }),
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] }),
    ]);
  };

  const markReadMutation = useMutation({
    mutationFn: (id: string) => markNotificationAsRead(accessToken!, id),
    onSuccess: async () => {
      await invalidateNotificationCaches();
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Unable to mark notification as read.', 'error');
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => markAllNotificationsAsRead(accessToken!),
    onSuccess: async (data) => {
      await invalidateNotificationCaches();
      showToast(
        data.updatedCount > 0
          ? `Marked ${data.updatedCount} notification${data.updatedCount === 1 ? '' : 's'} as read.`
          : 'All notifications are already read.',
        'success',
      );
    },
    onError: (err) => {
      showToast(
        err instanceof Error ? err.message : 'Unable to mark all notifications as read.',
        'error',
      );
    },
  });

  const notifications = notificationsQuery.data?.notifications ?? [];
  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;
  const pagination = notificationsQuery.data?.pagination;

  const handleOpenRelatedRequest = async (item: NotificationItem) => {
    const targetRoute = getNotificationTargetRoute(item, user?.role);
    if (!item.isRead && accessToken) {
      try {
        await markReadMutation.mutateAsync(item.id);
      } catch {
        // Still allow navigation even if background mark-read fails
      }
    }
    if (targetRoute) {
      navigate(targetRoute);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Badge tone="forest">Inbox &amp; Activity</Badge>
          <h1 className="mt-2 text-2xl font-bold text-charcoal-900">Notifications</h1>
          <p className="mt-1 text-sm text-charcoal-600">
            Stay updated on disposal request reviews, pickup scheduling, and physical handover
            confirmations.
          </p>
        </div>

        <Button
          variant="outline"
          disabled={unreadCount === 0 || markAllReadMutation.isPending}
          isLoading={markAllReadMutation.isPending}
          onClick={() => markAllReadMutation.mutate()}
        >
          <CheckCheck className="h-4 w-4" />
          Mark All as Read {unreadCount > 0 ? `(${unreadCount})` : ''}
        </Button>
      </div>

      <Card padding="sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2" role="group" aria-label="Filter notifications">
            <Button
              size="sm"
              variant={!unreadOnly ? 'primary' : 'outline'}
              onClick={() => {
                setUnreadOnly(false);
                setPage(1);
              }}
            >
              All Notifications
            </Button>
            <Button
              size="sm"
              variant={unreadOnly ? 'primary' : 'outline'}
              onClick={() => {
                setUnreadOnly(true);
                setPage(1);
              }}
            >
              Unread Only {unreadCount > 0 ? `(${unreadCount})` : ''}
            </Button>
          </div>

          <span className="text-xs text-charcoal-500">
            {unreadCount} unread notification{unreadCount === 1 ? '' : 's'}
          </span>
        </div>
      </Card>

      {notificationsQuery.isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Card key={idx} className="space-y-2">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-4 w-full" />
            </Card>
          ))}
        </div>
      )}

      {notificationsQuery.isError && (
        <Card className="border-red-200 bg-red-50">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
              <div>
                <h2 className="text-sm font-semibold text-red-950">Unable to load notifications</h2>
                <p className="mt-1 text-xs text-red-800">
                  {notificationsQuery.error instanceof Error
                    ? notificationsQuery.error.message
                    : 'Failed to retrieve notifications.'}
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void notificationsQuery.refetch()}
              isLoading={notificationsQuery.isRefetching}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        </Card>
      )}

      {!notificationsQuery.isLoading &&
        !notificationsQuery.isError &&
        notifications.length === 0 && (
          <EmptyState
            icon={<Bell className="h-6 w-6" />}
            title={unreadOnly ? 'No unread notifications' : 'No notifications yet'}
            description={
              unreadOnly
                ? 'You have caught up on all unread updates.'
                : 'Notifications will appear here when your disposal requests are submitted, scheduled, updated, or completed.'
            }
            action={
              unreadOnly ? (
                <Button variant="outline" onClick={() => setUnreadOnly(false)}>
                  View All Notifications
                </Button>
              ) : undefined
            }
          />
        )}

      {!notificationsQuery.isLoading &&
        !notificationsQuery.isError &&
        notifications.length > 0 && (
          <>
            <div className="space-y-3">
              {notifications.map((item) => {
                const targetRoute = getNotificationTargetRoute(item, user?.role);
                return (
                  <Card
                    key={item.id}
                    className={
                      !item.isRead
                        ? 'border-forest-700/40 bg-forest-50/40'
                        : 'border-surface-border bg-white'
                    }
                  >
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                      <div className="flex items-start gap-3.5">
                        <div
                          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                            !item.isRead ? 'bg-forest-100' : 'bg-surface-muted'
                          }`}
                        >
                          {getNotificationIcon(item.type, item.isRead)}
                        </div>
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-sm font-semibold text-charcoal-900">
                              {item.title}
                            </h2>
                            {!item.isRead ? (
                              <Badge tone="forest">Unread</Badge>
                            ) : (
                              <Badge tone="neutral">
                                <CheckCircle2 className="mr-1 h-3 w-3" />
                                Read
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-charcoal-700">{item.message}</p>
                          <p className="text-xs text-charcoal-500">
                            {formatDisplayDateTime(item.createdAt)}
                            {item.request?.requestNumber ? ` • ${item.request.requestNumber}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {!item.isRead && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={markReadMutation.isPending}
                            onClick={() => markReadMutation.mutate(item.id)}
                          >
                            Mark as Read
                          </Button>
                        )}
                        {targetRoute && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => void handleOpenRelatedRequest(item)}
                          >
                            View Request
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>

            {pagination && pagination.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-surface-border pt-4 text-sm">
                <span className="text-charcoal-500">
                  Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pagination.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
    </div>
  );
}
