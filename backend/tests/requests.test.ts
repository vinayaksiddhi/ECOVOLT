import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import express from 'express';
import {
  CollectionMode,
  ItemCondition,
  RequestStatus,
  UserRole,
  VerificationStatus,
  type PrismaClient,
} from '@prisma/client';
import { createAuthenticateMiddleware } from '../src/middleware/auth';
import { errorHandler } from '../src/middleware/errorHandler';
import { createRequestsRouter } from '../src/modules/requests/requests.routes';
import {
  cancelDisposalRequest,
  createDisposalRequest,
  getRequestById,
  listCitizenRequests,
} from '../src/modules/requests/requests.service';
import type { AuthenticatedUser } from '../src/types/express';

const citizen1Id = '11111111-1111-4111-8111-111111111111';
const citizen2Id = '22222222-2222-4222-8222-222222222222';
const recycler1UserId = '33333333-3333-4333-8333-333333333331';
const recycler2UserId = '33333333-3333-4333-8333-333333333332';
const adminId = '99999999-9999-4999-8999-999999999999';

const laptopCatId = '44444444-4444-4444-8444-444444444401';
const batteryCatId = '44444444-4444-4444-8444-444444444409';

const itemCitizen1Id = '55555555-5555-4555-8555-555555555501';
const itemCitizen1CollectedId = '55555555-5555-4555-8555-555555555502';
const itemCitizen2Id = '55555555-5555-4555-8555-555555555503';

const verifiedDropoffPartnerId = '66666666-6666-4666-8666-666666666601';
const pendingPartnerId = '66666666-6666-4666-8666-666666666602';
const otherPartnerId = '66666666-6666-4666-8666-666666666603';
const preCollectedReqId = '77777777-7777-4777-8777-777777777799';

function makeAuthUser(
  id: string,
  role: UserRole,
  partnerId?: string,
): AuthenticatedUser {
  const now = new Date();
  return {
    id,
    email: `${id}@ecycle.test`,
    role,
    isActive: true,
    isDemo: false,
    profile: {
      id: `prof-${id}`,
      userId: id,
      fullName: `${role} User`,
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
    partner: partnerId
      ? {
          id: partnerId,
          userId: id,
          organizationName: 'Test Partner',
          registrationNumber: null,
          email: 'partner@test.com',
          phone: '+918000000001',
          address: 'Bengaluru',
          city: 'Bengaluru',
          state: 'Karnataka',
          postalCode: '560064',
          latitude: 13.1,
          longitude: 77.6,
          serviceAreas: ['Yelahanka'],
          supportsPickup: true,
          supportsDropoff: true,
          operatingHours: '9-5',
          verificationStatus: VerificationStatus.VERIFIED,
          verificationRemarks: null,
          verifiedAt: now,
          verifiedById: adminId,
          isDemo: false,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        }
      : null,
  };
}

function makeFakePrisma() {
  const items = new Map([
    [
      itemCitizen1Id,
      {
        id: itemCitizen1Id,
        userId: citizen1Id,
        categoryId: laptopCatId,
        itemName: 'ThinkPad X1',
        quantity: 1,
        description: 'Old laptop',
        condition: ItemCondition.NON_WORKING,
        imagePath: null,
        approxAddress: 'Yelahanka',
        latitude: 13.1,
        longitude: 77.59,
        category: { id: laptopCatId, name: 'Laptops', slug: 'laptops', isBatteryCategory: false },
      },
    ],
    [
      itemCitizen1CollectedId,
      {
        id: itemCitizen1CollectedId,
        userId: citizen1Id,
        categoryId: laptopCatId,
        itemName: 'Collected Laptop',
        quantity: 1,
        description: 'Already collected',
        condition: ItemCondition.WORKING,
        imagePath: null,
        approxAddress: 'Yelahanka',
        latitude: null,
        longitude: null,
        category: { id: laptopCatId, name: 'Laptops', slug: 'laptops', isBatteryCategory: false },
      },
    ],
    [
      itemCitizen2Id,
      {
        id: itemCitizen2Id,
        userId: citizen2Id,
        categoryId: batteryCatId,
        itemName: 'Power Bank',
        quantity: 1,
        description: 'Swollen cell',
        condition: ItemCondition.DAMAGED,
        imagePath: null,
        approxAddress: 'Hebbal',
        latitude: null,
        longitude: null,
        category: {
          id: batteryCatId,
          name: 'Batteries & Power Banks',
          slug: 'batteries-power-banks',
          isBatteryCategory: true,
        },
      },
    ],
  ]);

  const partners = new Map([
    [
      verifiedDropoffPartnerId,
      {
        id: verifiedDropoffPartnerId,
        userId: recycler1UserId,
        organizationName: 'EcoDrop Hub',
        address: 'MG Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560001',
        phone: '+918000000102',
        email: 'ecodrop@test.com',
        supportsPickup: false,
        supportsDropoff: true,
        verificationStatus: VerificationStatus.VERIFIED,
        isActive: true,
        isDemo: true,
        acceptedCategoryIds: [laptopCatId],
      },
    ],
    [
      pendingPartnerId,
      {
        id: pendingPartnerId,
        userId: recycler2UserId,
        organizationName: 'Pending Hub',
        address: 'Peenya',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560058',
        phone: '+918000000103',
        email: 'pending@test.com',
        supportsPickup: true,
        supportsDropoff: true,
        verificationStatus: VerificationStatus.PENDING,
        isActive: true,
        isDemo: true,
        acceptedCategoryIds: [laptopCatId, batteryCatId],
      },
    ],
    [
      otherPartnerId,
      {
        id: otherPartnerId,
        userId: recycler2UserId,
        organizationName: 'Battery Only Hub',
        address: 'Indiranagar',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560038',
        phone: '+918000000104',
        email: 'battery@test.com',
        supportsPickup: true,
        supportsDropoff: true,
        verificationStatus: VerificationStatus.VERIFIED,
        isActive: true,
        isDemo: false,
        acceptedCategoryIds: [batteryCatId],
      },
    ],
  ]);

  interface StoredRequest {
    id: string;
    requestNumber: string;
    userId: string;
    itemId: string;
    partnerId: string;
    collectionMode: CollectionMode;
    preferredDate: Date;
    pickupAddress: string | null;
    latitude: number | null;
    longitude: number | null;
    userNotes: string | null;
    status: RequestStatus;
    rejectionReason: string | null;
    cancellationReason: string | null;
    createdAt: Date;
    updatedAt: Date;
  }

  interface StoredHistory {
    id: string;
    requestId: string;
    fromStatus: RequestStatus | null;
    toStatus: RequestStatus;
    changedById: string;
    actorRole: UserRole;
    remarks: string | null;
    createdAt: Date;
  }

  const requests = new Map<string, StoredRequest>([
    [
      preCollectedReqId,
      {
        id: preCollectedReqId,
        requestNumber: 'ECY-2026-PRE001',
        userId: citizen1Id,
        itemId: itemCitizen1CollectedId,
        partnerId: verifiedDropoffPartnerId,
        collectionMode: CollectionMode.PICKUP,
        preferredDate: new Date('2026-12-25T00:00:00.000Z'),
        pickupAddress: 'Yelahanka',
        latitude: null,
        longitude: null,
        userNotes: null,
        status: RequestStatus.COLLECTED,
        rejectionReason: null,
        cancellationReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],
  ]);

  const histories: StoredHistory[] = [];
  const notifications: Array<{ userId: string; requestId: string; title: string }> = [];
  let seq = 1;

  const hydrateFromStore = (r: StoredRequest) => ({
    ...r,
    item: items.get(r.itemId)!,
    partner: partners.get(r.partnerId)!,
    pickupSchedule: null,
    disposalRecord: null,
    statusHistory: histories
      .filter((h) => h.requestId === r.id)
      .map((h) => ({
        ...h,
        changedBy: { id: h.changedById, role: h.actorRole, profile: { fullName: `${h.actorRole} Name` } },
      })),
  });

  const txClient = {
    ewasteItem: {
      findUnique: async ({ where }: { where: { id: string } }) => items.get(where.id) ?? null,
    },
    ewasteRequest: {
      findFirst: async ({
        where,
      }: {
        where: { itemId: string; status: { in: RequestStatus[] } };
      }) => {
        for (const r of requests.values()) {
          if (r.itemId === where.itemId && where.status.in.includes(r.status)) {
            return r;
          }
        }
        return null;
      },
      findUnique: async ({ where }: { where: { id: string } }) => {
        const found = requests.get(where.id);
        return found ? hydrateFromStore(found) : null;
      },
      findUniqueOrThrow: async ({ where }: { where: { id: string } }) => {
        const found = requests.get(where.id);
        if (!found) throw new Error('Not found');
        return hydrateFromStore(found);
      },
      create: async ({ data }: { data: Omit<StoredRequest, 'id' | 'createdAt' | 'updatedAt' | 'rejectionReason' | 'cancellationReason'> }) => {
        const id = `77777777-7777-4777-8777-77777777770${seq++}`;
        const row: StoredRequest = {
          id,
          ...data,
          rejectionReason: null,
          cancellationReason: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        requests.set(id, row);
        return hydrateFromStore(row);
      },
      update: async ({ where, data }: { where: { id: string }; data: Partial<StoredRequest> }) => {
        const existing = requests.get(where.id)!;
        const next = { ...existing, ...data, updatedAt: new Date() };
        requests.set(where.id, next);
        return hydrateFromStore(next);
      },
      findMany: async ({ where }: { where: { userId: string; status?: RequestStatus } }) =>
        Array.from(requests.values())
          .filter((r) => r.userId === where.userId && (!where.status || r.status === where.status))
          .map(hydrateFromStore),
      count: async ({ where }: { where: { userId: string; status?: RequestStatus } }) =>
        Array.from(requests.values()).filter(
          (r) => r.userId === where.userId && (!where.status || r.status === where.status),
        ).length,
    },
    partner: {
      findUnique: async ({
        where,
      }: {
        where: { id: string };
        include?: { partnerCategories?: { where?: { categoryId?: string } } };
      }) => {
        const p = partners.get(where.id);
        if (!p) return null;
        return {
          ...p,
          partnerCategories: p.acceptedCategoryIds.map((cid) => ({ id: `pc-${cid}`, categoryId: cid })),
        };
      },
      findFirst: async ({
        where,
      }: {
        where: {
          id: string;
          partnerCategories?: { some?: { categoryId?: string } };
        };
      }) => {
        const p = partners.get(where.id);
        if (!p) return null;
        const targetCat = where.partnerCategories?.some?.categoryId;
        if (targetCat && !p.acceptedCategoryIds.includes(targetCat)) return null;
        return { id: p.id };
      },
    },
    statusHistory: {
      create: async ({ data }: { data: Omit<StoredHistory, 'id' | 'createdAt'> }) => {
        const h: StoredHistory = {
          id: `hist-${histories.length + 1}`,
          ...data,
          createdAt: new Date(),
        };
        histories.push(h);
        return {
          ...h,
          changedBy: { id: h.changedById, role: h.actorRole, profile: { fullName: `${h.actorRole} Name` } },
        };
      },
    },
    pickupSchedule: {
      update: async () => {},
    },
    notification: {
      findFirst: async ({
        where,
      }: {
        where: { userId: string; requestId?: string | null; title?: string };
      }) => {
        const match = notifications.find(
          (n) =>
            n.userId === where.userId &&
            n.requestId === where.requestId &&
            n.title === where.title,
        );
        return match ? { id: 'notif-existing' } : null;
      },
      create: async ({ data }: { data: { userId: string; requestId: string; title: string } }) => {
        notifications.push(data);
        return data;
      },
    },
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>) => fn(txClient),
  };

  // Patch partnerCategories filter inside partner.findUnique properly
  const origPartnerFindUnique = txClient.partner.findUnique;
  txClient.partner.findUnique = async (args) => {
    const res = await origPartnerFindUnique(args);
    if (!res) return null;
    const targetCat = args.include?.partnerCategories?.where?.categoryId;
    if (targetCat) {
      return {
        ...res,
        partnerCategories: res.partnerCategories.filter((pc) => pc.categoryId === targetCat),
      };
    }
    return res;
  };

  return { db: txClient as unknown as PrismaClient, histories, notifications };
}

async function withServer(
  app: express.Express,
  run: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Failed to bind test server');
  }
  const baseUrl = `http://127.0.0.1:${address.port}`;
  try {
    await run(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
}

function futureDateString(daysAhead = 3): string {
  const d = new Date(Date.now() + daysAhead * 86_400_000);
  return d.toISOString().slice(0, 10);
}

test('requests API enforces business rules, lifecycle, ownership, cancellation, and StatusHistory', async () => {
  const { db, histories, notifications } = makeFakePrisma();
  const storageOps = { createSignedUrl: async () => null };

  const users: Record<string, AuthenticatedUser> = {
    citizen1: makeAuthUser(citizen1Id, UserRole.CITIZEN),
    citizen2: makeAuthUser(citizen2Id, UserRole.CITIZEN),
    recycler1: makeAuthUser(recycler1UserId, UserRole.RECYCLER, verifiedDropoffPartnerId),
    recycler2: makeAuthUser(recycler2UserId, UserRole.RECYCLER, otherPartnerId),
    admin: makeAuthUser(adminId, UserRole.ADMIN),
  };

  const authMw = createAuthenticateMiddleware({
    verifyToken: async (tok) => ({ id: tok, email: `${tok}@ecycle.test` }),
    findUserById: async (id) => users[id] ?? null,
  });

  const app = express();
  app.use(express.json());
  app.use(
    '/api/v1/requests',
    createRequestsRouter({
      authenticateMiddleware: authMw,
      createRequestFn: (actor, input) => createDisposalRequest(actor, input, db, storageOps),
      listMyRequestsFn: (uid, query) => listCitizenRequests(uid, query, db, storageOps),
      getRequestByIdFn: (id, actor) => getRequestById(id, actor, db, storageOps),
      cancelRequestFn: (id, actor, input) => cancelDisposalRequest(id, actor, input, db, storageOps),
    }),
  );
  app.use(errorHandler);

  await withServer(app, async (baseUrl) => {
    // 1. Manual status override rejected (403)
    const statusOverride = await fetch(`${baseUrl}/api/v1/requests`, {
      method: 'POST',
      headers: { Authorization: 'Bearer citizen1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        itemId: itemCitizen1Id,
        partnerId: verifiedDropoffPartnerId,
        collectionMode: 'DROPOFF',
        preferredDate: futureDateString(),
        status: 'COMPLETED',
      }),
    });
    assert.equal(statusOverride.status, 403);

    // 2. Invalid item ownership -> 403
    const foreignItem = await fetch(`${baseUrl}/api/v1/requests`, {
      method: 'POST',
      headers: { Authorization: 'Bearer citizen1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        itemId: itemCitizen2Id,
        partnerId: verifiedDropoffPartnerId,
        collectionMode: 'DROPOFF',
        preferredDate: futureDateString(),
      }),
    });
    assert.equal(foreignItem.status, 403);

    // 3. Ineligible (PENDING) partner -> 422
    const pendingPartner = await fetch(`${baseUrl}/api/v1/requests`, {
      method: 'POST',
      headers: { Authorization: 'Bearer citizen1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        itemId: itemCitizen1Id,
        partnerId: pendingPartnerId,
        collectionMode: 'DROPOFF',
        preferredDate: futureDateString(),
      }),
    });
    assert.equal(pendingPartner.status, 422);

    // 4. Category not accepted by verified partner -> 422
    const wrongCategory = await fetch(`${baseUrl}/api/v1/requests`, {
      method: 'POST',
      headers: { Authorization: 'Bearer citizen1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        itemId: itemCitizen1Id,
        partnerId: otherPartnerId,
        collectionMode: 'DROPOFF',
        preferredDate: futureDateString(),
      }),
    });
    assert.equal(wrongCategory.status, 422);

    // 5. Unsupported collection mode (PICKUP on dropoff-only partner) -> 422
    const badMode = await fetch(`${baseUrl}/api/v1/requests`, {
      method: 'POST',
      headers: { Authorization: 'Bearer citizen1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        itemId: itemCitizen1Id,
        partnerId: verifiedDropoffPartnerId,
        collectionMode: 'PICKUP',
        preferredDate: futureDateString(),
        pickupAddress: 'BMSIT&M Gate, Yelahanka',
      }),
    });
    assert.equal(badMode.status, 422);

    // 6. Valid request creation -> 201 + initial StatusHistory + partner Notification
    const createdRes = await fetch(`${baseUrl}/api/v1/requests`, {
      method: 'POST',
      headers: { Authorization: 'Bearer citizen1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        itemId: itemCitizen1Id,
        partnerId: verifiedDropoffPartnerId,
        collectionMode: 'DROPOFF',
        preferredDate: futureDateString(),
        userNotes: 'Dropping off Saturday morning',
      }),
    });
    assert.equal(createdRes.status, 201);
    const createdBody = (await createdRes.json()) as {
      request: {
        id: string;
        status: string;
        statusHistory: Array<{ fromStatus: string | null; toStatus: string }>;
      };
    };
    const reqId = createdBody.request.id;
    assert.equal(createdBody.request.status, 'SUBMITTED');
    assert.equal(createdBody.request.statusHistory.length, 1);
    assert.equal(createdBody.request.statusHistory[0].fromStatus, null);
    assert.equal(createdBody.request.statusHistory[0].toStatus, 'SUBMITTED');
    assert.equal(notifications.length, 1);

    // 7. Duplicate active request for same item -> 409
    const dupRes = await fetch(`${baseUrl}/api/v1/requests`, {
      method: 'POST',
      headers: { Authorization: 'Bearer citizen1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        itemId: itemCitizen1Id,
        partnerId: verifiedDropoffPartnerId,
        collectionMode: 'DROPOFF',
        preferredDate: futureDateString(),
      }),
    });
    assert.equal(dupRes.status, 409);

    // 8. Unauthorized read & cancel by citizen2 or unassigned recycler2 -> 403
    const crossRead = await fetch(`${baseUrl}/api/v1/requests/${reqId}`, {
      headers: { Authorization: 'Bearer citizen2' },
    });
    assert.equal(crossRead.status, 403);

    const unassignedRecyclerRead = await fetch(`${baseUrl}/api/v1/requests/${reqId}`, {
      headers: { Authorization: 'Bearer recycler2' },
    });
    assert.equal(unassignedRecyclerRead.status, 403);

    const crossCancel = await fetch(`${baseUrl}/api/v1/requests/${reqId}/cancel`, {
      method: 'POST',
      headers: { Authorization: 'Bearer citizen2', 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Unauthorized' }),
    });
    assert.equal(crossCancel.status, 403);

    // Assigned recycler and admin CAN read request
    const assignedRead = await fetch(`${baseUrl}/api/v1/requests/${reqId}`, {
      headers: { Authorization: 'Bearer recycler1' },
    });
    assert.equal(assignedRead.status, 200);

    const adminRead = await fetch(`${baseUrl}/api/v1/requests/${reqId}`, {
      headers: { Authorization: 'Bearer admin' },
    });
    assert.equal(adminRead.status, 200);

    // 9. Post-collection cancellation blocked -> 409
    const collectedCancel = await fetch(`${baseUrl}/api/v1/requests/${preCollectedReqId}/cancel`, {
      method: 'POST',
      headers: { Authorization: 'Bearer citizen1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Too late' }),
    });
    assert.equal(collectedCancel.status, 409);

    // 10. Successful cancellation -> 200 & StatusHistory consistency
    const cancelOk = await fetch(`${baseUrl}/api/v1/requests/${reqId}/cancel`, {
      method: 'POST',
      headers: { Authorization: 'Bearer citizen1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Changed travel plans' }),
    });
    assert.equal(cancelOk.status, 200);
    const cancelledBody = (await cancelOk.json()) as {
      request: {
        status: string;
        cancellationReason: string;
        statusHistory: Array<{ fromStatus: string | null; toStatus: string }>;
      };
    };
    assert.equal(cancelledBody.request.status, 'CANCELLED');
    assert.equal(cancelledBody.request.cancellationReason, 'Changed travel plans');
    assert.equal(cancelledBody.request.statusHistory.length, 2);
    assert.equal(cancelledBody.request.statusHistory[1].fromStatus, 'SUBMITTED');
    assert.equal(cancelledBody.request.statusHistory[1].toStatus, 'CANCELLED');
    assert.equal(histories.length, 2);

    // 11. Repeated cancellation -> 409
    const repeatCancel = await fetch(`${baseUrl}/api/v1/requests/${reqId}/cancel`, {
      method: 'POST',
      headers: { Authorization: 'Bearer citizen1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Cancel again' }),
    });
    assert.equal(repeatCancel.status, 409);

    // 12. List citizen requests -> 200
    const myRes = await fetch(`${baseUrl}/api/v1/requests/my`, {
      headers: { Authorization: 'Bearer citizen1' },
    });
    assert.equal(myRes.status, 200);
    const myBody = (await myRes.json()) as { requests: unknown[]; pagination: { total: number } };
    assert.equal(myBody.pagination.total, 2);
  });
});
