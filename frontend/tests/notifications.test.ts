import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import {
  formatUnreadBadgeCount,
  getNotificationTargetRoute,
} from '../src/components/notifications/notificationUtils.ts';
import { ApiError, apiRequest } from '../src/lib/api.ts';

test('formatUnreadBadgeCount handles zero, normal counts, and >99 capping', () => {
  assert.equal(formatUnreadBadgeCount(0), null);
  assert.equal(formatUnreadBadgeCount(null), null);
  assert.equal(formatUnreadBadgeCount(1), '1');
  assert.equal(formatUnreadBadgeCount(42), '42');
  assert.equal(formatUnreadBadgeCount(120), '99+');
});

test('getNotificationTargetRoute resolves role-appropriate request routes safely', () => {
  assert.equal(
    getNotificationTargetRoute({ requestId: 'req-123' }, 'CITIZEN'),
    '/dashboard/requests/req-123',
  );
  assert.equal(
    getNotificationTargetRoute({ requestId: 'req-123' }, 'RECYCLER'),
    '/recycler/requests/req-123',
  );
  assert.equal(getNotificationTargetRoute({ requestId: null }, 'CITIZEN'), null);
});

test('notification HTTP helpers handle list, unread count, mark-read, mark-all, and error responses', async () => {
  const state = {
    notifications: [
      {
        id: 'n1',
        userId: 'u1',
        requestId: 'req-1',
        title: 'Request Accepted (ECY-2026-0001)',
        message: 'Accepted by partner',
        type: 'REQUEST_UPDATE',
        isRead: false,
        readAt: null as string | null,
        createdAt: '2026-12-17T01:00:00Z',
        request: { id: 'req-1', requestNumber: 'ECY-2026-0001', status: 'ACCEPTED' },
      },
      {
        id: 'n2',
        userId: 'u1',
        requestId: null,
        title: 'System Notice',
        message: 'Welcome to E-Cycle',
        type: 'SYSTEM',
        isRead: false,
        readAt: null as string | null,
        createdAt: '2026-12-17T00:00:00Z',
        request: null,
      },
    ],
  };

  const server = http.createServer((req, res) => {
    assert.equal(req.headers.authorization, 'Bearer tok');

    if (req.url === '/api/v1/notifications' && req.method === 'GET') {
      const unreadCount = state.notifications.filter((n) => !n.isRead).length;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          notifications: state.notifications,
          unreadCount,
          pagination: { page: 1, limit: 15, total: 2, totalPages: 1 },
        }),
      );
      return;
    }

    if (req.url === '/api/v1/notifications/unread-count' && req.method === 'GET') {
      const unreadCount = state.notifications.filter((n) => !n.isRead).length;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ unreadCount }));
      return;
    }

    if (req.url === '/api/v1/notifications/n1/read' && req.method === 'PATCH') {
      state.notifications[0].isRead = true;
      state.notifications[0].readAt = '2026-12-17T02:00:00Z';
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ notification: state.notifications[0] }));
      return;
    }

    if (req.url === '/api/v1/notifications/read-all' && req.method === 'PATCH') {
      let updatedCount = 0;
      for (const n of state.notifications) {
        if (!n.isRead) {
          n.isRead = true;
          n.readAt = '2026-12-17T02:05:00Z';
          updatedCount += 1;
        }
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ updatedCount }));
      return;
    }

    if (req.url === '/api/v1/notifications/missing/read' && req.method === 'PATCH') {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: { code: 'NOTIFICATION_NOT_FOUND', message: 'Notification not found.' },
        }),
      );
      return;
    }

    res.writeHead(404);
    res.end();
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('Bind failed');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const initial = await apiRequest<{
      notifications: Array<{ id: string; isRead: boolean }>;
      unreadCount: number;
    }>(`${baseUrl}/api/v1/notifications`, { accessToken: 'tok' });
    assert.equal(initial.notifications.length, 2);
    assert.equal(initial.unreadCount, 2);

    const marked = await apiRequest<{ notification: { isRead: boolean } }>(
      `${baseUrl}/api/v1/notifications/n1/read`,
      { method: 'PATCH', accessToken: 'tok' },
    );
    assert.equal(marked.notification.isRead, true);

    const countMid = await apiRequest<{ unreadCount: number }>(
      `${baseUrl}/api/v1/notifications/unread-count`,
      { accessToken: 'tok' },
    );
    assert.equal(countMid.unreadCount, 1);

    const readAll = await apiRequest<{ updatedCount: number }>(
      `${baseUrl}/api/v1/notifications/read-all`,
      { method: 'PATCH', accessToken: 'tok' },
    );
    assert.equal(readAll.updatedCount, 1);

    const countFinal = await apiRequest<{ unreadCount: number }>(
      `${baseUrl}/api/v1/notifications/unread-count`,
      { accessToken: 'tok' },
    );
    assert.equal(countFinal.unreadCount, 0);

    await assert.rejects(
      () =>
        apiRequest(`${baseUrl}/api/v1/notifications/missing/read`, {
          method: 'PATCH',
          accessToken: 'tok',
        }),
      (err: unknown) => err instanceof ApiError && err.status === 404,
    );
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
