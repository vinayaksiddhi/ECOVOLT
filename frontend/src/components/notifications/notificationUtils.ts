import type { UserRole } from '../../types/auth.ts';
import type { NotificationItem } from '../../types/notification.ts';

export function formatUnreadBadgeCount(count: number | undefined | null): string | null {
  if (!count || count <= 0) return null;
  return count > 99 ? '99+' : String(count);
}

export function getNotificationTargetRoute(
  notification: Pick<NotificationItem, 'requestId'>,
  role: UserRole | undefined,
): string | null {
  if (!notification.requestId) return null;
  const encodedId = encodeURIComponent(notification.requestId);
  switch (role) {
    case 'CITIZEN':
      return `/dashboard/requests/${encodedId}`;
    case 'RECYCLER':
      return `/recycler/requests/${encodedId}`;
    case 'ADMIN':
      return `/admin/requests`;
    default:
      return null;
  }
}
