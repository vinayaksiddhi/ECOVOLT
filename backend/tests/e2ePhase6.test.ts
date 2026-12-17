import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import {
  CollectionMode,
  DisposalOutcome,
  ItemCondition,
  NotificationType,
  RequestStatus,
  ScheduleStatus,
  UserRole,
  VerificationStatus,
  type PrismaClient,
} from '@prisma/client';
import { parseAllowedFrontendOrigins } from '../src/config/env';
import { createAuthenticateMiddleware } from '../src/middleware/auth';
import { errorHandler, notFoundHandler } from '../src/middleware/errorHandler';
import { cancelDisposalRequest } from '../src/modules/requests/requests.service';
import { createRequestsRouter } from '../src/modules/requests/requests.routes';
import { createAdminRouter } from '../src/modules/admin/admin.routes';
import { updateAdminUserStatus } from '../src/modules/admin/admin.service';
import { createRecyclerRouter } from '../src/modules/recycler/recycler.routes';
import { listRecyclerRequests } from '../src/modules/recycler/recycler.service';
import type { AuthenticatedUser } from '../src/types/express';

const adminId = '99999999-9999-4999-8999-999999999999';
const citizen1Id = '11111111-1111-4111-8111-111111111101';
const recycler1Id = '22222222-2222-4222-8222-222222222201';
const disabledCitizenId = '11111111-1111-4111-8111-111111111109';
const partner1Id = '33333333-3333-4333-8333-333333333301';
const request1Id = '77777777-7777-4777-8777-777777777701';

function buildIntegrationMock() {
  const now = new Date();
  const users: AuthenticatedUser[] = [
    {
      id: adminId,
      email: 'admin@ecycle.test',
      role: UserRole.ADMIN,
      isActive: true,
      isDemo: false,
      profile: {
        id: 'p-admin',
        userId: adminId,
        fullName: 'Platform Admin',
        phone: null,
        addressLine: null,
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: null,
        latitude: null,
        longitude: null,
        createdAt: now,
        updatedAt: now,
      },
      partner: null,
    },
    {
      id: citizen1Id,
      email: 'citizen1@ecycle.test',
      role: UserRole.CITIZEN,
      isActive: true,
      isDemo: false,
      profile: {
        id: 'p-cit1',
        userId: citizen1Id,
        fullName: 'Aarav Citizen',
        phone: '+919900011122',
        addressLine: 'BMSIT Campus',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560064',
        latitude: 13.1336,
        longitude: 77.5674,
        createdAt: now,
        updatedAt: now,
      },
      partner: null,
    },
    {
      id: disabledCitizenId,
      email: 'disabled@ecycle.test',
      role: UserRole.CITIZEN,
      isActive: false,
      isDemo: false,
      profile: null,
      partner: null,
    },
    {
      id: recycler1Id,
      email: 'recycler1@ecycle.test',
      role: UserRole.RECYCLER,
      isActive: true,
      isDemo: false,
      profile: {
        id: 'p-rec1',
        userId: recycler1Id,
        fullName: 'Partner Operator',
        phone: '+918011112222',
        addressLine: 'Yelahanka',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560064',
        latitude: 13.1,
        longitude: 77.59,
        createdAt: now,
        updatedAt: now,
      },
      partner: {
        id: partner1Id,
        userId: recycler1Id,
        organizationName: 'GreenCircuit Hub',
        registrationNumber: 'KSPCB-01',
        email: 'recycler1@ecycle.test',
        phone: '+918011112222',
        address: 'Yelahanka',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560064',
        latitude: 13.1,
        longitude: 77.59,
        serviceAreas: ['Yelahanka'],
        supportsPickup: true,
        supportsDropoff: true,
        operatingHours: '9-6',
        verificationStatus: VerificationStatus.VERIFIED,
        verificationRemarks: null,
        verifiedAt: now,
        verifiedById: adminId,
        isDemo: false,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    },
  ];

  const requests = [
    {
      id: request1Id,
      requestNumber: 'ECY-2026-SEC01',
      userId: citizen1Id,
      itemId: 'item-1',
      partnerId: partner1Id,
      collectionMode: CollectionMode.PICKUP,
      preferredDate: new Date('2026-12-25T00:00:00.000Z'),
      pickupAddress: 'BMSIT Main Gate',
      latitude: 13.1336,
      longitude: 77.5674,
      userNotes: 'Handle carefully',
      status: RequestStatus.PICKUP_SCHEDULED,
      rejectionReason: null as string | null,
      cancellationReason: null as string | null,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const schedules = [
    {
      id: 'sched-1',
      requestId: request1Id,
      partnerId: partner1Id,
      scheduledDate: new Date('2026-12-26T00:00:00.000Z'),
      timeSlot: '10:00 AM - 12:00 PM',
      collectorName: 'Ramesh',
      collectorPhone: '+919988776655',
      vehicleInfo: 'KA-01-EV',
      notes: null as string | null,
      status: ScheduleStatus.SCHEDULED,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const statusHistories: Array<{
    id: string;
    requestId: string;
    fromStatus: RequestStatus | null;
    toStatus: RequestStatus;
    changedById: string;
    actorRole: UserRole;
    remarks: string | null;
    createdAt: Date;
  }> = [];

  const notifications: Array<{
    id: string;
    userId: string;
    requestId: string | null;
    title: string;
    message: string;
    type: NotificationType;
  }> = [];

  const partnerObj = users.find((u) => u.id === recycler1Id)!.partner!;

  const db = {
    user: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        users.find((u) => u.id === where.id) ?? null,
      findUniqueOrThrow: async ({ where }: { where: { id: string } }) => {
        const found = users.find((u) => u.id === where.id);
        if (!found) throw new Error('User not found');
        return found;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { isActive: boolean };
      }) => {
        const target = users.find((u) => u.id === where.id)!;
        target.isActive = data.isActive;
        return target;
      },
    },
    partner: {
      findUnique: async ({ where }: { where: { userId?: string; id?: string } }) =>
        partnerObj.userId === where.userId || partnerObj.id === where.id ? partnerObj : null,
      updateMany: async ({
        where,
        data,
      }: {
        where: { userId?: string };
        data: { isActive: boolean };
      }) => {
        if (!where.userId || partnerObj.userId === where.userId) {
          partnerObj.isActive = data.isActive;
          return { count: 1 };
        }
        return { count: 0 };
      },
    },
    ewasteRequest: {
      findUnique: async ({ where }: { where: { id: string } }) => {
        const r = requests.find((x) => x.id === where.id);
        if (!r) return null;
        return {
          ...r,
          partner: partnerObj,
          pickupSchedule: schedules.find((s) => s.requestId === r.id) ?? null,
        };
      },
      findUniqueOrThrow: async ({ where }: { where: { id: string } }) => {
        const r = requests.find((x) => x.id === where.id)!;
        return {
          ...r,
          user: users.find((u) => u.id === r.userId)!,
          item: {
            id: 'item-1',
            itemName: 'Test Laptop',
            quantity: 1,
            description: 'Battery faulty',
            condition: ItemCondition.NON_WORKING,
            imagePath: null,
            approxAddress: 'BMSIT',
            latitude: 13.1,
            longitude: 77.5,
            category: {
              id: 'cat-1',
              name: 'Laptops',
              slug: 'laptops',
              isBatteryCategory: false,
            },
          },
          partner: partnerObj,
          pickupSchedule: schedules.find((s) => s.requestId === r.id) ?? null,
          disposalRecord: null as { outcomeStatus: DisposalOutcome } | null,
          statusHistory: statusHistories
            .filter((h) => h.requestId === r.id)
            .map((h) => ({
              ...h,
              changedBy: {
                id: h.changedById,
                role: h.actorRole,
                profile: { fullName: h.actorRole },
              },
            })),
        };
      },
      findMany: async () => [],
      count: async () => 0,
      groupBy: async () => [],
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { status?: RequestStatus; cancellationReason?: string | null };
      }) => {
        const target = requests.find((r) => r.id === where.id)!;
        if (data.status !== undefined) target.status = data.status;
        if (data.cancellationReason !== undefined) {
          target.cancellationReason = data.cancellationReason;
        }
        return target;
      },
    },
    pickupSchedule: {
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { status: ScheduleStatus };
      }) => {
        const target = schedules.find((s) => s.id === where.id)!;
        target.status = data.status;
        return target;
      },
    },
    statusHistory: {
      create: async ({ data }: { data: (typeof statusHistories)[number] }) => {
        const entry = { ...data, id: `h-${statusHistories.length + 1}`, createdAt: new Date() };
        statusHistories.push(entry);
        return entry;
      },
    },
    notification: {
      findFirst: async ({
        where,
      }: {
        where: { userId: string; requestId: string | null; title: string; message: string };
      }) =>
        notifications.find(
          (n) =>
            n.userId === where.userId &&
            n.requestId === where.requestId &&
            n.title === where.title &&
            n.message === where.message,
        ) ?? null,
      create: async ({ data }: { data: (typeof notifications)[number] }) => {
        const entry = { ...data, id: `n-${notifications.length + 1}` };
        notifications.push(entry);
        return entry;
      },
    },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(db),
  };

  return {
    db: db as unknown as PrismaClient,
    users,
    partnerObj,
    schedules,
    notifications,
    statusHistories,
  };
}

test('Phase 6 security audit: helmet headers, CORS, disabled accounts, recycler-partner deactivation cascade, and dual cancellation alerts', async () => {
  const { db, users, partnerObj, schedules, notifications } = buildIntegrationMock();

  const tokenMap = new Map<string, AuthenticatedUser>([
    ['admin-tok', users[0]],
    ['citizen-tok', users[1]],
    ['disabled-tok', users[2]],
    ['recycler-tok', users[3]],
  ]);

  const authMw = createAuthenticateMiddleware({
    verifyToken: async (token) => {
      const user = tokenMap.get(token);
      if (!user) throw new Error('Invalid token');
      return { id: user.id, email: user.email };
    },
    findUserById: async (id) => users.find((u) => u.id === id) ?? null,
  });

  const app = express();
  app.use(helmet());
  app.use(cors({ origin: 'http://localhost:5173', credentials: true }));
  app.use(express.json());
  app.use(
    '/api/v1/requests',
    createRequestsRouter({
      authenticateMiddleware: authMw,
      cancelRequestFn: (id, actor, input) => cancelDisposalRequest(id, actor, input, db, {}),
    }),
  );
  app.use(
    '/api/v1/recycler',
    createRecyclerRouter({
      authenticateMiddleware: authMw,
      listRequestsFn: (actor, query) => listRecyclerRequests(actor, query, db, {}),
    }),
  );
  app.use(
    '/api/v1/admin',
    createAdminRouter({
      authenticateMiddleware: authMw,
      updateUserStatusFn: (targetId, actor, input) =>
        updateAdminUserStatus(targetId, actor, input, db),
    }),
  );
  app.use(notFoundHandler);
  app.use(errorHandler);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));

  try {
    const port = (server.address() as { port: number }).port;
    const base = `http://127.0.0.1:${port}/api/v1`;

    // 1. Helmet headers and CORS header present on allowed origin
    const corsProbe = await fetch(`${base}/recycler/requests`, {
      headers: { Origin: 'http://localhost:5173' },
    });
    assert.equal(corsProbe.status, 401);
    assert.equal(corsProbe.headers.get('access-control-allow-origin'), 'http://localhost:5173');
    assert.equal(corsProbe.headers.get('x-content-type-options'), 'nosniff');

    // 2. Disabled account receives 403 ACCOUNT_DISABLED
    const disabledRes = await fetch(`${base}/requests/my`, {
      headers: { Authorization: 'Bearer disabled-tok' },
    });
    assert.equal(disabledRes.status, 403);
    const disabledBody = (await disabledRes.json()) as { error: { code: string } };
    assert.equal(disabledBody.error.code, 'ACCOUNT_DISABLED');

    // 3. Admin cancels a scheduled pickup -> cancels schedule AND notifies BOTH citizen & recycler
    const adminCancelRes = await fetch(`${base}/requests/${request1Id}/cancel`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer admin-tok',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });
    assert.equal(adminCancelRes.status, 200);
    assert.equal(schedules[0].status, ScheduleStatus.CANCELLED);
    assert.ok(notifications.some((n) => n.userId === citizen1Id));
    assert.ok(notifications.some((n) => n.userId === recycler1Id));

    // 4. Admin deactivates recycler user -> cascades Partner.isActive = false and blocks future API access
    const deactivateRes = await fetch(`${base}/admin/users/${recycler1Id}/status`, {
      method: 'PATCH',
      headers: {
        Authorization: 'Bearer admin-tok',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ isActive: false }),
    });
    assert.equal(deactivateRes.status, 200);
    assert.equal(partnerObj.isActive, false);

    const blockedRecRes = await fetch(`${base}/recycler/requests`, {
      headers: { Authorization: 'Bearer recycler-tok' },
    });
    assert.equal(blockedRecRes.status, 403);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('parseAllowedFrontendOrigins normalizes comma-separated origins and blocks wildcard', () => {
  assert.deepEqual(
    parseAllowedFrontendOrigins(' https://ecovolt.vercel.app/ , https://preview.ecovolt.app, * , '),
    ['https://ecovolt.vercel.app', 'https://preview.ecovolt.app'],
  );
});
