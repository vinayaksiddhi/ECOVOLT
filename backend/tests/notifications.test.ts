import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import express from 'express';
import { NotificationType, RequestStatus, UserRole, type PrismaClient } from '@prisma/client';
import { createAuthenticateMiddleware } from '../src/middleware/auth';
import { errorHandler } from '../src/middleware/errorHandler';
import { createNotificationsRouter } from '../src/modules/notifications/notifications.routes';
import {
  getUnreadNotificationCount,
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationDto,
} from '../src/modules/notifications/notifications.service';
import {
  buildLifecycleNotificationContent,
  createDeduplicatedNotification,
} from '../src/modules/notifications/notificationTemplates';
import type { AuthenticatedUser } from '../src/types/express';

const user1Id = '11111111-1111-4111-8111-111111111111';
const user2Id = '22222222-2222-4222-8222-222222222222';
const notif1Id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
const notif2Id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
const notifOtherId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3';

function makeAuthUser(id: string): AuthenticatedUser {
  const now = new Date();
  return {
    id,
    email: `${id}@ecycle.test`,
    role: UserRole.CITIZEN,
    isActive: true,
    isDemo: false,
    profile: {
      id: `prof-${id}`,
      userId: id,
      fullName: 'Citizen Test',
      phone: null,
      addressLine: null,
      city: null,
      state: null,
      postalCode: null,
      latitude: null,
      longitude: null,
      createdAt: now,
      updatedAt: now,
    },
    partner: null,
  };
}

function makeFakePrisma() {
  const rows: NotificationDto[] = [
    {
      id: notif1Id,
      userId: user1Id,
      requestId: 'req-1',
      title: 'Request Accepted (ECY-2026-0001)',
      message: 'Your disposal request ECY-2026-0001 has been accepted.',
      type: NotificationType.REQUEST_UPDATE,
      isRead: false,
      readAt: null,
      createdAt: new Date('2026-12-17T01:00:00Z'),
      request: { id: 'req-1', requestNumber: 'ECY-2026-0001', status: RequestStatus.ACCEPTED },
    },
    {
      id: notif2Id,
      userId: user1Id,
      requestId: 'req-2',
      title: 'Pickup Scheduled (ECY-2026-0002)',
      message: 'Pickup scheduled for 2026-12-20.',
      type: NotificationType.REQUEST_UPDATE,
      isRead: false,
      readAt: null,
      createdAt: new Date('2026-12-17T02:00:00Z'),
      request: {
        id: 'req-2',
        requestNumber: 'ECY-2026-0002',
        status: RequestStatus.PICKUP_SCHEDULED,
      },
    },
    {
      id: notifOtherId,
      userId: user2Id,
      requestId: 'req-3',
      title: 'Other User Notification',
      message: 'Private to user 2.',
      type: NotificationType.REQUEST_UPDATE,
      isRead: false,
      readAt: null,
      createdAt: new Date('2026-12-17T03:00:00Z'),
      request: null,
    },
  ];

  const db = {
    notification: {
      findMany: async ({
        where,
        skip = 0,
        take = 20,
      }: {
        where: { userId: string; isRead?: boolean };
        skip?: number;
        take?: number;
      }) =>
        rows
          .filter(
            (r) =>
              r.userId === where.userId &&
              (where.isRead === undefined || r.isRead === where.isRead),
          )
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .slice(skip, skip + take),
      count: async ({ where }: { where: { userId: string; isRead?: boolean } }) =>
        rows.filter(
          (r) =>
            r.userId === where.userId && (where.isRead === undefined || r.isRead === where.isRead),
        ).length,
      findUnique: async ({ where }: { where: { id: string } }) =>
        rows.find((r) => r.id === where.id) ?? null,
      findFirst: async ({
        where,
      }: {
        where: { userId: string; requestId?: string | null; title?: string; message?: string };
      }) =>
        rows.find(
          (r) =>
            r.userId === where.userId &&
            r.requestId === (where.requestId ?? null) &&
            r.title === where.title &&
            r.message === where.message,
        ) ?? null,
      create: async ({
        data,
      }: {
        data: {
          userId: string;
          requestId: string | null;
          title: string;
          message: string;
          type: NotificationType;
        };
      }) => {
        const created: NotificationDto = {
          id: `aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa9${rows.length + 1}`,
          ...data,
          isRead: false,
          readAt: null,
          createdAt: new Date(),
          request: null,
        };
        rows.push(created);
        return created;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { isRead: boolean; readAt: Date };
      }) => {
        const found = rows.find((r) => r.id === where.id)!;
        found.isRead = data.isRead;
        found.readAt = data.readAt;
        return found;
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { userId: string; isRead: boolean };
        data: { isRead: boolean; readAt: Date };
      }) => {
        let count = 0;
        for (const r of rows) {
          if (r.userId === where.userId && r.isRead === where.isRead) {
            r.isRead = data.isRead;
            r.readAt = data.readAt;
            count += 1;
          }
        }
        return { count };
      },
    },
  };

  return db as unknown as PrismaClient;
}

async function withServer(
  app: express.Express,
  run: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Bind failed');
  const baseUrl = `http://127.0.0.1:${address.port}`;
  try {
    await run(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
}

test('buildLifecycleNotificationContent covers all request lifecycle events and deduplication prevents duplicates', async () => {
  const statuses: RequestStatus[] = [
    RequestStatus.SUBMITTED,
    RequestStatus.UNDER_REVIEW,
    RequestStatus.ACCEPTED,
    RequestStatus.REJECTED,
    RequestStatus.PICKUP_SCHEDULED,
    RequestStatus.COLLECTED,
    RequestStatus.RECEIVED,
    RequestStatus.PROCESSING,
    RequestStatus.COMPLETED,
    RequestStatus.CANCELLED,
  ];

  for (const status of statuses) {
    const content = buildLifecycleNotificationContent({
      status,
      requestNumber: 'ECY-2026-1234',
      itemName: 'Laptop',
      collectionMode: 'PICKUP',
      rejectionReason: 'Damaged seal',
      cancellationReason: 'Plan changed',
      scheduledDate: '2026-12-20',
      timeSlot: '10 AM - 12 PM',
    });
    assert.ok(content.title.includes('ECY-2026-1234'));
    assert.ok(content.message.length > 10);
  }

  const rejected = buildLifecycleNotificationContent({
    status: RequestStatus.REJECTED,
    requestNumber: 'ECY-2026-1234',
    rejectionReason: 'Swollen cell outside pickup limit',
  });
  assert.ok(rejected.message.includes('Swollen cell outside pickup limit'));

  const fakeDb = makeFakePrisma();
  const first = await createDeduplicatedNotification(fakeDb, {
    userId: user1Id,
    requestId: 'req-dup',
    title: 'Request Completed (ECY-2026-9999)',
    message: 'Completed cleanly',
  });
  assert.ok(first);

  const second = await createDeduplicatedNotification(fakeDb, {
    userId: user1Id,
    requestId: 'req-dup',
    title: 'Request Completed (ECY-2026-9999)',
    message: 'Completed cleanly',
  });
  assert.equal(second, null);
});

test('notifications API enforces auth, ownership, pagination, unread count, idempotent read, and read-all', async () => {
  const fakeDb = makeFakePrisma();
  const users: Record<string, AuthenticatedUser> = {
    user1: makeAuthUser(user1Id),
    user2: makeAuthUser(user2Id),
  };

  const authMw = createAuthenticateMiddleware({
    verifyToken: async (tok) => ({ id: tok, email: `${tok}@ecycle.test` }),
    findUserById: async (id) => users[id] ?? null,
  });

  const app = express();
  app.use(express.json());
  app.use(
    '/api/v1/notifications',
    createNotificationsRouter({
      authenticateMiddleware: authMw,
      listFn: (uid, q) => listUserNotifications(uid, q, fakeDb),
      unreadCountFn: (uid) => getUnreadNotificationCount(uid, fakeDb),
      markReadFn: (uid, id) => markNotificationRead(uid, id, fakeDb),
      markAllReadFn: (uid) => markAllNotificationsRead(uid, fakeDb),
    }),
  );
  app.use(errorHandler);

  await withServer(app, async (baseUrl) => {
    const unauth = await fetch(`${baseUrl}/api/v1/notifications`);
    assert.equal(unauth.status, 401);

    // Paginated list scoped to user1
    const page1Res = await fetch(`${baseUrl}/api/v1/notifications?page=1&limit=1`, {
      headers: { Authorization: 'Bearer user1' },
    });
    assert.equal(page1Res.status, 200);
    const page1 = (await page1Res.json()) as {
      notifications: NotificationDto[];
      unreadCount: number;
      pagination: { total: number; totalPages: number };
    };
    assert.equal(page1.notifications.length, 1);
    assert.equal(page1.unreadCount, 2);
    assert.equal(page1.pagination.total, 2);
    assert.equal(page1.pagination.totalPages, 2);

    // Unread count endpoint
    const countRes = await fetch(`${baseUrl}/api/v1/notifications/unread-count`, {
      headers: { Authorization: 'Bearer user1' },
    });
    assert.equal(countRes.status, 200);
    assert.deepEqual(await countRes.json(), { unreadCount: 2 });

    // Cross-user mark read rejected (403)
    const crossRead = await fetch(`${baseUrl}/api/v1/notifications/${notifOtherId}/read`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer user1' },
    });
    assert.equal(crossRead.status, 403);

    // Invalid UUID -> 400, missing UUID -> 404
    const badId = await fetch(`${baseUrl}/api/v1/notifications/not-a-uuid/read`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer user1' },
    });
    assert.equal(badId.status, 400);

    const missingId = await fetch(
      `${baseUrl}/api/v1/notifications/99999999-9999-4999-8999-999999999999/read`,
      {
        method: 'PATCH',
        headers: { Authorization: 'Bearer user1' },
      },
    );
    assert.equal(missingId.status, 404);

    // Mark individual notification read + repeated read idempotency
    const mark1 = await fetch(`${baseUrl}/api/v1/notifications/${notif1Id}/read`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer user1' },
    });
    assert.equal(mark1.status, 200);
    const body1 = (await mark1.json()) as { notification: NotificationDto };
    assert.equal(body1.notification.isRead, true);
    assert.ok(body1.notification.readAt);

    const repeatMark1 = await fetch(`${baseUrl}/api/v1/notifications/${notif1Id}/read`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer user1' },
    });
    assert.equal(repeatMark1.status, 200);
    const bodyRepeat = (await repeatMark1.json()) as { notification: NotificationDto };
    assert.equal(bodyRepeat.notification.readAt, body1.notification.readAt);

    // Unread-only filter now shows 1 item
    const unreadRes = await fetch(`${baseUrl}/api/v1/notifications?unreadOnly=true`, {
      headers: { Authorization: 'Bearer user1' },
    });
    assert.equal(unreadRes.status, 200);
    const unreadBody = (await unreadRes.json()) as {
      notifications: NotificationDto[];
      unreadCount: number;
    };
    assert.equal(unreadBody.notifications.length, 1);
    assert.equal(unreadBody.unreadCount, 1);

    // Mark all read
    const readAllRes = await fetch(`${baseUrl}/api/v1/notifications/read-all`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer user1' },
    });
    assert.equal(readAllRes.status, 200);
    assert.deepEqual(await readAllRes.json(), { updatedCount: 1 });

    // User 2's notification remains untouched
    const user2Count = await fetch(`${baseUrl}/api/v1/notifications/unread-count`, {
      headers: { Authorization: 'Bearer user2' },
    });
    assert.deepEqual(await user2Count.json(), { unreadCount: 1 });
  });
});
