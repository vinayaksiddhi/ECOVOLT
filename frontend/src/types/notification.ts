import type { RequestStatus } from './request';

export type NotificationType = 'REQUEST_UPDATE' | 'PARTNER_VERIFICATION' | 'SYSTEM';

export interface NotificationItem {
  id: string;
  userId: string;
  requestId: string | null;
  title: string;
  message: string;
  type: NotificationType;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
  request: {
    id: string;
    requestNumber: string;
    status: RequestStatus;
  } | null;
}

export interface PaginatedNotificationsResponse {
  notifications: NotificationItem[];
  unreadCount: number;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
