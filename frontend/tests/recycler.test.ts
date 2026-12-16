import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import {
  canPartnerProcessRequests,
  disposalRecordFormSchema,
  formatVerificationNotice,
  getRecyclerAvailableActions,
  recyclerProfileFormSchema,
  schedulePickupFormSchema,
} from '../src/components/recycler/recyclerUtils.ts';
import { ApiError, apiRequest } from '../src/lib/api.ts';

test('canPartnerProcessRequests and formatVerificationNotice enforce verified & active standing', () => {
  assert.equal(canPartnerProcessRequests('VERIFIED', true), true);
  assert.equal(formatVerificationNotice('VERIFIED', true, null), null);

  assert.equal(canPartnerProcessRequests('PENDING', true), false);
  assert.match(
    formatVerificationNotice('PENDING', true, 'Checking CPCB registration') ?? '',
    /pending administrator verification.*Checking CPCB registration/,
  );

  assert.equal(canPartnerProcessRequests('REJECTED', true), false);
  assert.equal(canPartnerProcessRequests('SUSPENDED', true), false);
  assert.equal(canPartnerProcessRequests('VERIFIED', false), false);
  assert.match(
    formatVerificationNotice('VERIFIED', false, null) ?? '',
    /currently inactive/,
  );
});

test('getRecyclerAvailableActions mirrors valid lifecycle transitions for PICKUP and DROPOFF', () => {
  assert.deepEqual(getRecyclerAvailableActions('SUBMITTED', 'PICKUP'), [
    'START_REVIEW',
    'ACCEPT',
    'REJECT',
  ]);
  assert.deepEqual(getRecyclerAvailableActions('UNDER_REVIEW', 'DROPOFF'), [
    'ACCEPT',
    'REJECT',
  ]);
  assert.deepEqual(getRecyclerAvailableActions('ACCEPTED', 'PICKUP'), ['SCHEDULE_PICKUP']);
  assert.deepEqual(getRecyclerAvailableActions('ACCEPTED', 'DROPOFF'), ['CONFIRM_HANDOVER']);
  assert.deepEqual(getRecyclerAvailableActions('PICKUP_SCHEDULED', 'PICKUP'), [
    'RESCHEDULE_PICKUP',
    'MARK_COLLECTED',
  ]);
  assert.deepEqual(getRecyclerAvailableActions('COLLECTED', 'PICKUP'), ['CONFIRM_HANDOVER']);
  assert.deepEqual(getRecyclerAvailableActions('RECEIVED', 'PICKUP'), [
    'START_PROCESSING',
    'MARK_COMPLETED',
    'UPDATE_DISPOSAL_RECORD',
  ]);
  assert.deepEqual(getRecyclerAvailableActions('PROCESSING', 'DROPOFF'), [
    'MARK_COMPLETED',
    'UPDATE_DISPOSAL_RECORD',
  ]);
  assert.deepEqual(getRecyclerAvailableActions('REJECTED', 'PICKUP'), []);
  assert.deepEqual(getRecyclerAvailableActions('COMPLETED', 'DROPOFF'), []);
  assert.deepEqual(getRecyclerAvailableActions('CANCELLED', 'PICKUP'), []);
});

test('recycler Zod schemas validate pickup scheduling, disposal record, and partner profile inputs', () => {
  const futureDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  assert.equal(
    schedulePickupFormSchema.safeParse({
      scheduledDate: futureDate,
      timeSlot: '10:00 AM - 12:00 PM',
      collectorName: 'Ramesh K',
      collectorPhone: '+919988776655',
      vehicleInfo: 'KA-01-EV-101',
      notes: 'Main gate pickup',
    }).success,
    true,
  );

  // Past date rejected
  assert.equal(
    schedulePickupFormSchema.safeParse({
      scheduledDate: '2020-01-01',
      timeSlot: '10:00 AM - 12:00 PM',
      collectorName: 'Ramesh K',
      collectorPhone: '+919988776655',
      vehicleInfo: '',
      notes: '',
    }).success,
    false,
  );

  // Disposal record allows empty weightKg but rejects negative numbers
  assert.equal(
    disposalRecordFormSchema.safeParse({
      actualQuantity: 2,
      weightKg: '',
      processingMethod: 'Manual dismantling',
      processingNotes: 'Intact unit',
      outcomeStatus: 'HANDED_OVER',
      referenceCode: 'MAN-01',
      remarks: 'Received',
    }).success,
    true,
  );
  assert.equal(
    disposalRecordFormSchema.safeParse({
      actualQuantity: 2,
      weightKg: '-5',
      processingMethod: '',
      processingNotes: '',
      outcomeStatus: 'HANDED_OVER',
      referenceCode: '',
      remarks: '',
    }).success,
    false,
  );

  // Profile requires at least pickup or dropoff
  assert.equal(
    recyclerProfileFormSchema.safeParse({
      organizationName: 'GreenCircuit Hub',
      registrationNumber: 'KSPCB-01',
      email: 'ops@greencircuit.test',
      phone: '+918011112222',
      address: 'Plot 14, Yelahanka',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560064',
      operatingHours: '9 AM - 6 PM',
      serviceAreasText: 'Yelahanka, Hebbal',
      supportsPickup: false,
      supportsDropoff: false,
    }).success,
    false,
  );
});

test('recycler API requests attach tokens and propagate 403/409 errors cleanly', async () => {
  const server = http.createServer((req, res) => {
    if (req.url === '/api/v1/recycler/requests' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          requests: [],
          summary: {
            total: 4,
            incoming: 1,
            accepted: 1,
            pickupScheduled: 1,
            inCollectionOrFacility: 0,
            completed: 1,
            rejected: 0,
            cancelled: 0,
          },
          pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
        }),
      );
      return;
    }

    if (req.url === '/api/v1/recycler/requests/req-1/status' && req.method === 'PATCH') {
      if (req.headers.authorization === 'Bearer pending-token') {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: {
              code: 'PARTNER_NOT_VERIFIED',
              message: 'Only active, verified partner organisations can process disposal requests.',
            },
          }),
        );
        return;
      }

      res.writeHead(409, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: {
            code: 'INVALID_STATE_TRANSITION',
            message: 'Transition from SUBMITTED to COMPLETED is not permitted.',
          },
        }),
      );
      return;
    }

    res.writeHead(404);
    res.end();
  });

  await new Promise<void>((resolve) => server.listen(0, resolve));
  const port = (server.address() as { port: number }).port;
  const base = `http://127.0.0.1:${port}/api/v1`;

  try {
    const listRes = await apiRequest<{
      summary: { total: number; incoming: number; completed: number };
    }>(`${base}/recycler/requests`, {
      method: 'GET',
      accessToken: 'verified-token',
    });
    assert.equal(listRes.summary.total, 4);
    assert.equal(listRes.summary.incoming, 1);

    await assert.rejects(
      () =>
        apiRequest(`${base}/recycler/requests/req-1/status`, {
          method: 'PATCH',
          accessToken: 'pending-token',
          body: JSON.stringify({ status: 'ACCEPTED' }),
        }),
      (err: unknown) =>
        err instanceof ApiError && err.status === 403 && err.code === 'PARTNER_NOT_VERIFIED',
    );

    await assert.rejects(
      () =>
        apiRequest(`${base}/recycler/requests/req-1/status`, {
          method: 'PATCH',
          accessToken: 'verified-token',
          body: JSON.stringify({ status: 'COMPLETED' }),
        }),
      (err: unknown) =>
        err instanceof ApiError && err.status === 409 && err.code === 'INVALID_STATE_TRANSITION',
    );
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
