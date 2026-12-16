import { Prisma, type PrismaClient } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import type { ListNotificationsQuery } from './notifications.validation';

const notificationSelect = {
  id: true,
  userId: true,
  requestId: true,
  title: true,
  message: true,
  type: true,
  isRead: true,
  readAt: true,
  createdAt: true,
  request: {
    select: {
      id: true,
      requestNumber: true,
      status: true,
    },
  },
} satisfies Prisma.NotificationSelect;

export type NotificationDto = Prisma.NotificationGetPayload<{
  select: typeof notificationSelect;
}>;

export async function listUserNotifications(
  userId: string,
  query: ListNotificationsQuery,
  db: PrismaClient = prisma,
) {
  const where: Prisma.NotificationWhereInput = {
    userId,
    ...(query.unreadOnly ? { isRead: false } : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [notifications, total, unreadCount] = await Promise.all([
    db.notification.findMany({
      where,
      select: notificationSelect,
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.limit,
    }),
    db.notification.count({ where }),
    db.notification.count({ where: { userId, isRead: false } }),
  ]);

  return {
    notifications,
    unreadCount,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getUnreadNotificationCount(
  userId: string,
  db: PrismaClient = prisma,
): Promise<number> {
  return db.notification.count({
    where: { userId, isRead: false },
  });
}

export async function markNotificationRead(
  userId: string,
  notificationId: string,
  db: PrismaClient = prisma,
): Promise<NotificationDto> {
  const existing = await db.notification.findUnique({
    where: { id: notificationId },
    select: notificationSelect,
  });

  if (!existing) {
    throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found.');
  }

  if (existing.userId !== userId) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'You do not have permission to update another user’s notification.',
    );
  }

  if (existing.isRead) {
    return existing;
  }

  return db.notification.update({
    where: { id: notificationId },
    data: {
      isRead: true,
      readAt: new Date(),
    },
    select: notificationSelect,
  });
}

export async function markAllNotificationsRead(
  userId: string,
  db: PrismaClient = prisma,
): Promise<{ updatedCount: number }> {
  const result = await db.notification.updateMany({
    where: { userId, isRead: false },
    data: {
      isRead: true,
      readAt: new Date(),
    },
  });

  return { updatedCount: result.count };
}
