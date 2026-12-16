import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import {
  computeCitizenDashboardStats,
  filterRequestsBySearch,
  isRequestCancellable,
  REQUEST_STATUS_META,
  sortStatusHistoryChronological,
} from '../src/components/citizen/requestUtils.ts';
import { ApiError, apiRequest } from '../src/lib/api.ts';
import type { RequestStatus } from '../src/types/request.ts';

test('computeCitizenDashboardStats accurately aggregates submitted, in-progress, and completed counts', () => {
  const sample: Array<{ status: RequestStatus }> = [
    { status: 'SUBMITTED' },
    { status: 'SUBMITTED' },
    { status: 'UNDER_REVIEW' },
    { status: 'ACCEPTED' },
    { status: 'PICKUP_SCHEDULED' },
    { status: 'COLLECTED' },
    { status: 'RECEIVED' },
    { status: 'PROCESSING' },
    { status: 'COMPLETED' },
    { status: 'CANCELLED' },
    { status: 'REJECTED' },
  ];

  const stats = computeCitizenDashboardStats(sample, 11);
  assert.deepEqual(stats, {
    total: 11,
    submitted: 2,
    inProgress: 6,
    completed: 1,
  });
});

test('isRequestCancellable permits only pre-collection statuses', () => {
  assert.equal(isRequestCancellable('SUBMITTED'), true);
  assert.equal(isRequestCancellable('UNDER_REVIEW'), true);
  assert.equal(isRequestCancellable('ACCEPTED'), true);
  assert.equal(isRequestCancellable('PICKUP_SCHEDULED'), true);

  assert.equal(isRequestCancellable('COLLECTED'), false);
  assert.equal(isRequestCancellable('RECEIVED'), false);
  assert.equal(isRequestCancellable('PROCESSING'), false);
  assert.equal(isRequestCancellable('COMPLETED'), false);
  assert.equal(isRequestCancellable('REJECTED'), false);
  assert.equal(isRequestCancellable('CANCELLED'), false);

  assert.equal(Object.keys(REQUEST_STATUS_META).length, 10);
});

test('filterRequestsBySearch filters by requestNumber, itemName, or partner name', () => {
  const rows = [
    {
      requestNumber: 'ECY-2026-AAA111',
      item: { itemName: 'Dell Latitude E7470' },
      partner: { organizationName: 'GreenCircuit Hub' },
    },
    {
      requestNumber: 'ECY-2026-BBB222',
      item: { itemName: 'Anker PowerCore 10000' },
      partner: { organizationName: 'EcoDrop Recovery' },
    },
  ];

  assert.equal(filterRequestsBySearch(rows, '').length, 2);
  assert.equal(filterRequestsBySearch(rows, 'aaa111').length, 1);
  assert.equal(filterRequestsBySearch(rows, 'powercore')[0].requestNumber, 'ECY-2026-BBB222');
  assert.equal(filterRequestsBySearch(rows, 'greencircuit')[0].requestNumber, 'ECY-2026-AAA111');
});

test('sortStatusHistoryChronological sorts timeline events oldest-to-newest without mutating input', () => {
  const unsorted = [
    { id: '2', createdAt: '2026-12-17T08:30:00.000Z', toStatus: 'ACCEPTED' },
    { id: '1', createdAt: '2026-12-17T06:00:00.000Z', toStatus: 'SUBMITTED' },
    { id: '3', createdAt: '2026-12-17T10:15:00.000Z', toStatus: 'CANCELLED' },
  ];

  const sorted = sortStatusHistoryChronological(unsorted);
  assert.deepEqual(
    sorted.map((s) => s.id),
    ['1', '2', '3'],
  );
  assert.deepEqual(
    unsorted.map((s) => s.id),
    ['2', '1', '3'],
  );
});

test('cancellation API request handles success and structured 409 error responses', async () => {
  const server = http.createServer((req, res) => {
    if (req.url === '/api/v1/requests/req-ok/cancel' && req.method === 'POST') {
      assert.equal(req.headers.authorization, 'Bearer tok');
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          request: { id: 'req-ok', status: 'CANCELLED', cancellationReason: 'Changed plan' },
        }),
      );
      return;
    }
    if (req.url === '/api/v1/requests/req-done/cancel' && req.method === 'POST') {
      res.writeHead(409, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: {
            code: 'INVALID_STATE_TRANSITION',
            message: 'Request is already in CANCELLED status.',
          },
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
    const ok = await apiRequest<{ request: { status: string } }>(
      `${baseUrl}/api/v1/requests/req-ok/cancel`,
      {
        method: 'POST',
        accessToken: 'tok',
        body: JSON.stringify({ reason: 'Changed plan' }),
      },
    );
    assert.equal(ok.request.status, 'CANCELLED');

    await assert.rejects(
      () =>
        apiRequest(`${baseUrl}/api/v1/requests/req-done/cancel`, {
          method: 'POST',
          accessToken: 'tok',
          body: JSON.stringify({ reason: 'Repeat' }),
        }),
      (err: unknown) =>
        err instanceof ApiError &&
        err.status === 409 &&
        err.code === 'INVALID_STATE_TRANSITION',
    );
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
