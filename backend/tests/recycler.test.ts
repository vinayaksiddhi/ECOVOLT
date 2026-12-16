import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import express from 'express';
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
import { createAuthenticateMiddleware } from '../src/middleware/auth';
import { errorHandler } from '../src/middleware/errorHandler';
import { createRecyclerRouter } from '../src/modules/recycler/recycler.routes';
import {
  getRecyclerProfile,
  getRecyclerRequestById,
  listRecyclerRequests,
  listRecyclerSchedules,
  scheduleRecyclerPickup,
  updateRecyclerDisposalRecord,
  updateRecyclerProfile,
  updateRecyclerRequestStatus,
} from '../src/modules/recycler/recycler.service';
import type { AuthenticatedUser } from '../src/types/express';

const citizenId = '11111111-1111-4111-8111-111111111111';
const recycler1UserId = '22222222-2222-4222-8222-222222222201';
const recycler2UserId = '22222222-2222-4222-8222-222222222202';
const pendingRecyclerUserId = '22222222-2222-4222-8222-222222222203';
const unlinkedRecyclerUserId = '22222222-2222-4222-8222-222222222204';
const adminUserId = '99999999-9999-4999-8999-999999999999';

const partner1Id = '33333333-3333-4333-8333-333333333301';
const partner2Id = '33333333-3333-4333-8333-333333333302';
const pendingPartnerId = '33333333-3333-4333-8333-333333333303';

const laptopCatId = '44444444-4444-4444-8444-444444444401';
const batteryCatId = '44444444-4444-4444-8444-444444444409';
const missingCatId = '44444444-4444-4444-8444-444444444499';

const pickupRequestId = '55555555-5555-4555-8555-555555555501';
const dropoffRequestId = '55555555-5555-4555-8555-555555555502';
const rejectRequestId = '55555555-5555-4555-8555-555555555503';
const partner2RequestId = '55555555-5555-4555-8555-555555555504';
const pendingPartnerRequestId = '55555555-5555-4555-8555-555555555505';

function makeAuthUser(
  id: string,
  role: UserRole,
  partner?: { id: string; verificationStatus: VerificationStatus; isDemo?: boolean },
): AuthenticatedUser {
  const now = new Date();
  return {
    id,
    email: `${id}@ecycle.test`,
    role,
    isActive: true,
    isDemo: partner?.isDemo ?? false,
    profile: {
      id: `prof-${id}`,
      userId: id,
      fullName: `${role} Test User`,
      phone: '+919900001111',
      addressLine: 'BMSIT Campus',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560064',
      latitude: 13.1336,
      longitude: 77.5674,
      createdAt: now,
      updatedAt: now,
    },
    partner: partner
      ? {
          id: partner.id,
          userId: id,
          organizationName: `Partner ${partner.id}`,
          registrationNumber: 'REG-001',
          email: 'ops@partner.test',
          phone: '+918012345678',
          address: 'Yelahanka',
          city: 'Bengaluru',
          state: 'Karnataka',
          postalCode: '560064',
          latitude: 13.1,
          longitude: 77.59,
          serviceAreas: ['Yelahanka'],
          supportsPickup: true,
          supportsDropoff: true,
          operatingHours: '9 AM - 6 PM',
          verificationStatus: partner.verificationStatus,
          verificationRemarks: null,
          verifiedAt: partner.verificationStatus === VerificationStatus.VERIFIED ? now : null,
          verifiedById: partner.verificationStatus === VerificationStatus.VERIFIED ? adminUserId : null,
          isDemo: partner.isDemo ?? false,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        }
      : null,
  };
}

function buildMockDb() {
  const now = new Date();

  const categories = [
    { id: laptopCatId, name: 'Laptops', slug: 'laptops', isBatteryCategory: false, isActive: true, sortOrder: 1 },
    { id: batteryCatId, name: 'Batteries & Power Banks', slug: 'batteries-power-banks', isBatteryCategory: true, isActive: true, sortOrder: 9 },
  ];

  const partners = [
    {
      id: partner1Id,
      userId: recycler1UserId,
      organizationName: 'GreenCircuit North Hub',
      registrationNumber: 'REG-NORTH-01',
      email: 'north@greencircuit.test',
      phone: '+918011112222',
      address: 'Plot 14, Yelahanka',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560064',
      latitude: 13.1007,
      longitude: 77.5963,
      serviceAreas: ['Yelahanka', 'Hebbal'],
      supportsPickup: true,
      supportsDropoff: true,
      operatingHours: 'Mon-Sat 9-6',
      verificationStatus: VerificationStatus.VERIFIED,
      verificationRemarks: 'Verified live partner',
      verifiedAt: now,
      verifiedById: adminUserId,
      isDemo: false,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: partner2Id,
      userId: recycler2UserId,
      organizationName: 'EcoDrop Central',
      registrationNumber: 'REG-CENTRAL-02',
      email: 'central@ecodrop.test',
      phone: '+918033334444',
      address: 'MG Road',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560001',
      latitude: 12.9756,
      longitude: 77.6066,
      serviceAreas: ['MG Road'],
      supportsPickup: false,
      supportsDropoff: true,
      operatingHours: 'Mon-Sat 10-6',
      verificationStatus: VerificationStatus.VERIFIED,
      verificationRemarks: null,
      verifiedAt: now,
      verifiedById: adminUserId,
      isDemo: false,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: pendingPartnerId,
      userId: pendingRecyclerUserId,
      organizationName: 'Pending Recycler Org',
      registrationNumber: 'REG-PEND-03',
      email: 'pending@recycler.test',
      phone: '+918055556666',
      address: 'Peenya',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560058',
      latitude: 13.0285,
      longitude: 77.5197,
      serviceAreas: ['Peenya'],
      supportsPickup: true,
      supportsDropoff: true,
      operatingHours: 'Mon-Fri 9-5',
      verificationStatus: VerificationStatus.PENDING,
      verificationRemarks: 'Awaiting review',
      verifiedAt: null,
      verifiedById: null,
      isDemo: false,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
  ];

  let partnerCategories = [
    { id: 'pc-1', partnerId: partner1Id, categoryId: laptopCatId },
    { id: 'pc-2', partnerId: partner2Id, categoryId: laptopCatId },
    { id: 'pc-3', partnerId: pendingPartnerId, categoryId: laptopCatId },
  ];

  const requests = [
    {
      id: pickupRequestId,
      requestNumber: 'ECY-2026-REC01',
      userId: citizenId,
      itemId: 'item-1',
      partnerId: partner1Id,
      collectionMode: CollectionMode.PICKUP,
      preferredDate: new Date('2026-12-22T00:00:00.000Z'),
      pickupAddress: 'BMSIT&M Main Gate, Yelahanka',
      latitude: 13.1336,
      longitude: 77.5674,
      userNotes: 'Call before arrival',
      status: RequestStatus.SUBMITTED,
      rejectionReason: null as string | null,
      cancellationReason: null as string | null,
      createdAt: now,
      updatedAt: now,
      item: {
        id: 'item-1',
        itemName: 'Dell Latitude Laptop',
        quantity: 2,
        description: 'Older college lab laptops',
        condition: ItemCondition.NON_WORKING,
        imagePath: null as string | null,
        approxAddress: 'Yelahanka, Bengaluru',
        latitude: 13.1336,
        longitude: 77.5674,
        category: categories[0],
      },
    },
    {
      id: dropoffRequestId,
      requestNumber: 'ECY-2026-REC02',
      userId: citizenId,
      itemId: 'item-2',
      partnerId: partner1Id,
      collectionMode: CollectionMode.DROPOFF,
      preferredDate: new Date('2026-12-23T00:00:00.000Z'),
      pickupAddress: null as string | null,
      latitude: null as number | null,
      longitude: null as number | null,
      userNotes: 'Will drop off on Saturday',
      status: RequestStatus.SUBMITTED,
      rejectionReason: null as string | null,
      cancellationReason: null as string | null,
      createdAt: now,
      updatedAt: now,
      item: {
        id: 'item-2',
        itemName: 'Swollen Power Bank',
        quantity: 1,
        description: 'Taped terminals inside pouch',
        condition: ItemCondition.DAMAGED,
        imagePath: null as string | null,
        approxAddress: 'Yelahanka, Bengaluru',
        latitude: 13.1336,
        longitude: 77.5674,
        category: categories[1],
      },
    },
    {
      id: rejectRequestId,
      requestNumber: 'ECY-2026-REC03',
      userId: citizenId,
      itemId: 'item-3',
      partnerId: partner1Id,
      collectionMode: CollectionMode.PICKUP,
      preferredDate: new Date('2026-12-24T00:00:00.000Z'),
      pickupAddress: 'Yelahanka New Town',
      latitude: null,
      longitude: null,
      userNotes: null,
      status: RequestStatus.SUBMITTED,
      rejectionReason: null as string | null,
      cancellationReason: null as string | null,
      createdAt: now,
      updatedAt: now,
      item: {
        id: 'item-3',
        itemName: 'Damaged UPS Pack',
        quantity: 1,
        description: 'Leaking cell',
        condition: ItemCondition.DAMAGED,
        imagePath: null as string | null,
        approxAddress: 'Yelahanka',
        latitude: null,
        longitude: null,
        category: categories[1],
      },
    },
    {
      id: partner2RequestId,
      requestNumber: 'ECY-2026-REC04',
      userId: citizenId,
      itemId: 'item-4',
      partnerId: partner2Id,
      collectionMode: CollectionMode.DROPOFF,
      preferredDate: new Date('2026-12-25T00:00:00.000Z'),
      pickupAddress: null,
      latitude: null,
      longitude: null,
      userNotes: null,
      status: RequestStatus.SUBMITTED,
      rejectionReason: null,
      cancellationReason: null,
      createdAt: now,
      updatedAt: now,
      item: {
        id: 'item-4',
        itemName: 'Partner 2 Phone',
        quantity: 1,
        description: 'Screen cracked',
        condition: ItemCondition.NON_WORKING,
        imagePath: null,
        approxAddress: 'MG Road',
        latitude: null,
        longitude: null,
        category: categories[0],
      },
    },
    {
      id: pendingPartnerRequestId,
      requestNumber: 'ECY-2026-REC05',
      userId: citizenId,
      itemId: 'item-5',
      partnerId: pendingPartnerId,
      collectionMode: CollectionMode.PICKUP,
      preferredDate: new Date('2026-12-25T00:00:00.000Z'),
      pickupAddress: 'Peenya',
      latitude: null,
      longitude: null,
      userNotes: null,
      status: RequestStatus.SUBMITTED,
      rejectionReason: null,
      cancellationReason: null,
      createdAt: now,
      updatedAt: now,
      item: {
        id: 'item-5',
        itemName: 'Pending Partner Laptop',
        quantity: 1,
        description: 'Old unit',
        condition: ItemCondition.WORKING,
        imagePath: null,
        approxAddress: 'Peenya',
        latitude: null,
        longitude: null,
        category: categories[0],
      },
    },
  ];

  const schedules: Array<{
    id: string;
    requestId: string;
    partnerId: string;
    scheduledDate: Date;
    timeSlot: string;
    collectorName: string;
    collectorPhone: string;
    vehicleInfo: string | null;
    notes: string | null;
    status: ScheduleStatus;
    createdAt: Date;
    updatedAt: Date;
  }> = [];

  const disposalRecords: Array<{
    id: string;
    requestId: string;
    partnerId: string;
    confirmedById: string;
    handoverConfirmedAt: Date;
    actualQuantity: number;
    weightKg: number | null;
    processingMethod: string | null;
    processingNotes: string | null;
    outcomeStatus: DisposalOutcome;
    referenceCode: string | null;
    isVerifiedData: boolean;
    createdAt: Date;
    updatedAt: Date;
  }> = [];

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
    isRead: boolean;
    readAt: Date | null;
    createdAt: Date;
  }> = [];

  function hydratePartner(p: (typeof partners)[number]) {
    return {
      ...p,
      partnerCategories: partnerCategories
        .filter((pc) => pc.partnerId === p.id)
        .map((pc) => ({
          category: categories.find((c) => c.id === pc.categoryId)!,
        }))
        .filter((x) => Boolean(x.category)),
    };
  }

  function hydrateDbRequest(r: (typeof requests)[number]) {
    const partner = partners.find((p) => p.id === r.partnerId)!;
    return {
      ...r,
      user: {
        id: r.userId,
        profile: {
          fullName: 'Aarav Citizen',
          phone: '+919876500001',
          city: 'Bengaluru',
        },
      },
      partner,
      pickupSchedule: schedules.find((s) => s.requestId === r.id) ?? null,
      disposalRecord: disposalRecords.find((d) => d.requestId === r.id) ?? null,
      statusHistory: statusHistories
        .filter((h) => h.requestId === r.id)
        .map((h) => ({
          ...h,
          changedBy: {
            id: h.changedById,
            role: h.actorRole,
            profile: { fullName: 'Partner Operator' },
          },
        })),
    };
  }

  const db = {
    partner: {
      findUnique: async ({ where }: { where: { userId?: string; id?: string } }) => {
        const found = partners.find(
          (p) => (where.userId && p.userId === where.userId) || (where.id && p.id === where.id),
        );
        return found ? hydratePartner(found) : null;
      },
      findUniqueOrThrow: async ({ where }: { where: { id: string } }) => {
        const found = partners.find((p) => p.id === where.id);
        if (!found) throw new Error('Partner not found');
        return hydratePartner(found);
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Record<string, unknown>;
      }) => {
        const target = partners.find((p) => p.id === where.id)!;
        Object.assign(target, data, { updatedAt: new Date() });
        return target;
      },
    },
    ewasteCategory: {
      count: async ({ where }: { where: { id: { in: string[] }; isActive: boolean } }) =>
        categories.filter((c) => where.id.in.includes(c.id) && c.isActive === where.isActive).length,
    },
    partnerCategory: {
      deleteMany: async ({ where }: { where: { partnerId: string } }) => {
        partnerCategories = partnerCategories.filter((pc) => pc.partnerId !== where.partnerId);
      },
      createMany: async ({ data }: { data: Array<{ partnerId: string; categoryId: string }> }) => {
        for (const row of data) {
          partnerCategories.push({
            id: `pc-${partnerCategories.length + 1}`,
            partnerId: row.partnerId,
            categoryId: row.categoryId,
          });
        }
      },
    },
    ewasteRequest: {
      findUnique: async ({ where }: { where: { id: string } }) => {
        const found = requests.find((r) => r.id === where.id);
        return found ? hydrateDbRequest(found) : null;
      },
      findUniqueOrThrow: async ({ where }: { where: { id: string } }) => {
        const found = requests.find((r) => r.id === where.id);
        if (!found) throw new Error('Request not found');
        return hydrateDbRequest(found);
      },
      findMany: async ({ where, skip = 0, take = 20 }: { where: { partnerId: string; status?: RequestStatus; collectionMode?: CollectionMode; OR?: unknown[] }; skip?: number; take?: number }) => {
        const filtered = requests.filter((r) => {
          if (r.partnerId !== where.partnerId) return false;
          if (where.status && r.status !== where.status) return false;
          if (where.collectionMode && r.collectionMode !== where.collectionMode) return false;
          return true;
        });
        return filtered.slice(skip, skip + take).map(hydrateDbRequest);
      },
      count: async ({ where }: { where: { partnerId: string; status?: RequestStatus; collectionMode?: CollectionMode } }) =>
        requests.filter((r) => {
          if (r.partnerId !== where.partnerId) return false;
          if (where.status && r.status !== where.status) return false;
          if (where.collectionMode && r.collectionMode !== where.collectionMode) return false;
          return true;
        }).length,
      groupBy: async ({ where }: { where: { partnerId: string } }) => {
        const counts = new Map<RequestStatus, number>();
        for (const r of requests) {
          if (r.partnerId !== where.partnerId) continue;
          counts.set(r.status, (counts.get(r.status) ?? 0) + 1);
        }
        return Array.from(counts.entries()).map(([status, count]) => ({
          status,
          _count: { _all: count },
        }));
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { status?: RequestStatus; rejectionReason?: string | null };
      }) => {
        const target = requests.find((r) => r.id === where.id)!;
        if (data.status !== undefined) target.status = data.status;
        if (data.rejectionReason !== undefined) target.rejectionReason = data.rejectionReason;
        target.updatedAt = new Date();
        return target;
      },
    },
    pickupSchedule: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const created = {
          id: `sched-${schedules.length + 1}`,
          requestId: data.requestId as string,
          partnerId: data.partnerId as string,
          scheduledDate: data.scheduledDate as Date,
          timeSlot: data.timeSlot as string,
          collectorName: data.collectorName as string,
          collectorPhone: data.collectorPhone as string,
          vehicleInfo: (data.vehicleInfo as string | null) ?? null,
          notes: (data.notes as string | null) ?? null,
          status: data.status as ScheduleStatus,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        schedules.push(created);
        return created;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Record<string, unknown>;
      }) => {
        const target = schedules.find((s) => s.id === where.id)!;
        Object.assign(target, data, { updatedAt: new Date() });
        return target;
      },
      findMany: async ({
        where,
        skip = 0,
        take = 20,
      }: {
        where: { partnerId: string; status?: ScheduleStatus };
        skip?: number;
        take?: number;
      }) => {
        const filtered = schedules.filter((s) => {
          if (s.partnerId !== where.partnerId) return false;
          if (where.status && s.status !== where.status) return false;
          return true;
        });
        return filtered.slice(skip, skip + take).map((s) => {
          const req = requests.find((r) => r.id === s.requestId)!;
          return {
            ...s,
            request: {
              id: req.id,
              requestNumber: req.requestNumber,
              status: req.status,
              collectionMode: req.collectionMode,
              pickupAddress: req.pickupAddress,
              preferredDate: req.preferredDate,
              item: {
                itemName: req.item.itemName,
                quantity: req.item.quantity,
                category: {
                  name: req.item.category.name,
                  isBatteryCategory: req.item.category.isBatteryCategory,
                },
              },
              user: {
                profile: {
                  fullName: 'Aarav Citizen',
                  phone: '+919876500001',
                  city: 'Bengaluru',
                },
              },
            },
          };
        });
      },
      count: async ({ where }: { where: { partnerId: string; status?: ScheduleStatus } }) =>
        schedules.filter(
          (s) => s.partnerId === where.partnerId && (!where.status || s.status === where.status),
        ).length,
    },
    disposalRecord: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const created = {
          id: `disp-${disposalRecords.length + 1}`,
          requestId: data.requestId as string,
          partnerId: data.partnerId as string,
          confirmedById: data.confirmedById as string,
          handoverConfirmedAt: data.handoverConfirmedAt as Date,
          actualQuantity: data.actualQuantity as number,
          weightKg: (data.weightKg as number | null) ?? null,
          processingMethod: (data.processingMethod as string | null) ?? null,
          processingNotes: (data.processingNotes as string | null) ?? null,
          outcomeStatus: data.outcomeStatus as DisposalOutcome,
          referenceCode: (data.referenceCode as string | null) ?? null,
          isVerifiedData: data.isVerifiedData as boolean,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        disposalRecords.push(created);
        return created;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Record<string, unknown>;
      }) => {
        const target = disposalRecords.find((d) => d.id === where.id)!;
        Object.assign(target, data, { updatedAt: new Date() });
        return target;
      },
    },
    statusHistory: {
      create: async ({
        data,
      }: {
        data: {
          requestId: string;
          fromStatus: RequestStatus | null;
          toStatus: RequestStatus;
          changedById: string;
          actorRole: UserRole;
          remarks?: string | null;
        };
      }) => {
        const entry = {
          id: `hist-${statusHistories.length + 1}`,
          requestId: data.requestId,
          fromStatus: data.fromStatus,
          toStatus: data.toStatus,
          changedById: data.changedById,
          actorRole: data.actorRole,
          remarks: data.remarks ?? null,
          createdAt: new Date(),
        };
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
        const created = {
          id: `notif-${notifications.length + 1}`,
          userId: data.userId,
          requestId: data.requestId,
          title: data.title,
          message: data.message,
          type: data.type,
          isRead: false,
          readAt: null,
          createdAt: new Date(),
        };
        notifications.push(created);
        return created;
      },
    },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(db),
  };

  return {
    db: db as unknown as PrismaClient,
    schedules,
    disposalRecords,
    statusHistories,
    notifications,
  };
}

test('recycler API enforces auth, RBAC, partner linking, and verification status', async () => {
  const { db } = buildMockDb();

  const users = new Map<string, AuthenticatedUser>([
    [
      'token-recycler1',
      makeAuthUser(recycler1UserId, UserRole.RECYCLER, {
        id: partner1Id,
        verificationStatus: VerificationStatus.VERIFIED,
      }),
    ],
    [
      'token-pending',
      makeAuthUser(pendingRecyclerUserId, UserRole.RECYCLER, {
        id: pendingPartnerId,
        verificationStatus: VerificationStatus.PENDING,
      }),
    ],
    ['token-unlinked', makeAuthUser(unlinkedRecyclerUserId, UserRole.RECYCLER)],
    ['token-citizen', makeAuthUser(citizenId, UserRole.CITIZEN)],
    ['token-admin', makeAuthUser(adminUserId, UserRole.ADMIN)],
  ]);

  const authMw = createAuthenticateMiddleware({
    verifyToken: async (token) => {
      const user = users.get(token);
      if (!user) throw new Error('Invalid token');
      return { id: user.id, email: user.email };
    },
    findUserById: async (id) => Array.from(users.values()).find((u) => u.id === id) ?? null,
  });

  const app = express();
  app.use(express.json());
  app.use(
    '/api/v1/recycler',
    createRecyclerRouter({
      authenticateMiddleware: authMw,
      getProfileFn: (actor) => getRecyclerProfile(actor, db),
      updateProfileFn: (actor, input) => updateRecyclerProfile(actor, input, db),
      listRequestsFn: (actor, query) => listRecyclerRequests(actor, query, db, {}),
      getRequestByIdFn: (id, actor) => getRecyclerRequestById(id, actor, db, {}),
      updateStatusFn: (id, actor, input) => updateRecyclerRequestStatus(id, actor, input, db, {}),
      updateDisposalRecordFn: (id, actor, input) =>
        updateRecyclerDisposalRecord(id, actor, input, db, {}),
      schedulePickupFn: (id, actor, input) => scheduleRecyclerPickup(id, actor, input, db, {}),
      listSchedulesFn: (actor, query) => listRecyclerSchedules(actor, query, db),
    }),
  );
  app.use(errorHandler);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));

  try {
    const port = (server.address() as { port: number }).port;
    const base = `http://127.0.0.1:${port}/api/v1/recycler`;

    // 1. Unauthenticated -> 401
    const unauth = await fetch(`${base}/requests`);
    assert.equal(unauth.status, 401);

    // 2. Citizen & Admin blocked -> 403
    const citizenForbidden = await fetch(`${base}/requests`, {
      headers: { Authorization: 'Bearer token-citizen' },
    });
    assert.equal(citizenForbidden.status, 403);

    const adminForbidden = await fetch(`${base}/profile`, {
      headers: { Authorization: 'Bearer token-admin' },
    });
    assert.equal(adminForbidden.status, 403);

    // 3. Unlinked recycler -> 404 PARTNER_NOT_LINKED
    const unlinkedRes = await fetch(`${base}/profile`, {
      headers: { Authorization: 'Bearer token-unlinked' },
    });
    assert.equal(unlinkedRes.status, 404);
    const unlinkedJson = (await unlinkedRes.json()) as { error: { code: string } };
    assert.equal(unlinkedJson.error.code, 'PARTNER_NOT_LINKED');

    // 4. Privileged verification tampering rejected -> 403
    const tamperRes = await fetch(`${base}/profile`, {
      method: 'PATCH',
      headers: {
        Authorization: 'Bearer token-pending',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        organizationName: 'Hacked Partner',
        email: 'hack@test.com',
        phone: '+918011112222',
        address: 'Peenya',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560058',
        supportsPickup: true,
        supportsDropoff: true,
        verificationStatus: 'VERIFIED',
      }),
    });
    assert.equal(tamperRes.status, 403);

    // 5. Pending (unverified) partner blocked from accepting requests -> 403 PARTNER_NOT_VERIFIED
    const pendingAccept = await fetch(`${base}/requests/${pendingPartnerRequestId}/status`, {
      method: 'PATCH',
      headers: {
        Authorization: 'Bearer token-pending',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status: RequestStatus.ACCEPTED }),
    });
    assert.equal(pendingAccept.status, 403);
    const pendingErr = (await pendingAccept.json()) as { error: { code: string } };
    assert.equal(pendingErr.error.code, 'PARTNER_NOT_VERIFIED');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('recycler profile updates persist categories and validate invalid category IDs', async () => {
  const { db } = buildMockDb();
  const recycler1 = makeAuthUser(recycler1UserId, UserRole.RECYCLER, {
    id: partner1Id,
    verificationStatus: VerificationStatus.VERIFIED,
  });

  const initial = await getRecyclerProfile(recycler1, db);
  assert.equal(initial.categories.length, 1);
  assert.equal(initial.categories[0].id, laptopCatId);

  await assert.rejects(
    () =>
      updateRecyclerProfile(
        recycler1,
        {
          organizationName: 'GreenCircuit Updated',
          email: 'ops@greencircuit.test',
          phone: '+918011112222',
          address: 'Plot 14, Yelahanka',
          city: 'Bengaluru',
          state: 'Karnataka',
          postalCode: '560064',
          supportsPickup: true,
          supportsDropoff: true,
          serviceAreas: ['Yelahanka', 'Jakkur', 'Yelahanka'],
          categoryIds: [laptopCatId, missingCatId],
        },
        db,
      ),
    (err: unknown) => (err as { code?: string }).code === 'INVALID_CATEGORY',
  );

  const updated = await updateRecyclerProfile(
    recycler1,
    {
      organizationName: 'GreenCircuit North Hub Updated',
      registrationNumber: 'REG-NORTH-99',
      email: 'ops@greencircuit.test',
      phone: '+918011112222',
      address: 'Plot 14, Yelahanka New Town',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560064',
      latitude: 13.101,
      longitude: 77.597,
      serviceAreas: ['Yelahanka', 'Jakkur'],
      supportsPickup: true,
      supportsDropoff: true,
      operatingHours: 'Mon-Sat 9:00 AM - 6:30 PM',
      categoryIds: [laptopCatId, batteryCatId],
    },
    db,
  );

  assert.equal(updated.organizationName, 'GreenCircuit North Hub Updated');
  assert.equal(updated.categories.length, 2);
  assert.deepEqual(updated.serviceAreas, ['Yelahanka', 'Jakkur']);
});

test('recycler pickup workflow executes full lifecycle, scheduling, handover, disposal record, notifications, and blocks invalid actions', async () => {
  const { db, schedules, disposalRecords, statusHistories, notifications } = buildMockDb();
  const recycler1 = makeAuthUser(recycler1UserId, UserRole.RECYCLER, {
    id: partner1Id,
    verificationStatus: VerificationStatus.VERIFIED,
  });

  // Cross-partner access blocked
  await assert.rejects(
    () => getRecyclerRequestById(partner2RequestId, recycler1, db, {}),
    (err: unknown) => (err as { statusCode?: number; code?: string }).statusCode === 403,
  );

  // List hides citizen phone while SUBMITTED and returns summary counts
  const initialList = await listRecyclerRequests(recycler1, { page: 1, limit: 20 }, db, {});
  assert.equal(initialList.summary.total, 3);
  assert.equal(initialList.summary.incoming, 3);
  assert.equal(initialList.requests[0].citizen.phone, null);

  // Reject without reason blocked with 400 REJECTION_REASON_REQUIRED
  await assert.rejects(
    () =>
      updateRecyclerRequestStatus(
        rejectRequestId,
        recycler1,
        { status: RequestStatus.REJECTED, rejectionReason: '   ' },
        db,
        {},
      ),
    (err: unknown) =>
      (err as { statusCode?: number; code?: string }).statusCode === 400 &&
      (err as { code?: string }).code === 'REJECTION_REASON_REQUIRED',
  );

  // Valid reject with reason persists reason + history + citizen notification
  const rejected = await updateRecyclerRequestStatus(
    rejectRequestId,
    recycler1,
    {
      status: RequestStatus.REJECTED,
      rejectionReason: 'Leaking UPS battery requires specialised hazmat containment',
    },
    db,
    {},
  );
  assert.equal(rejected.status, RequestStatus.REJECTED);
  assert.match(rejected.rejectionReason ?? '', /hazmat containment/);

  // Terminal rejected request cannot transition again (409)
  await assert.rejects(
    () =>
      updateRecyclerRequestStatus(
        rejectRequestId,
        recycler1,
        { status: RequestStatus.ACCEPTED },
        db,
        {},
      ),
    (err: unknown) => (err as { statusCode?: number }).statusCode === 409,
  );

  // Invalid jump SUBMITTED -> COMPLETED blocked (409)
  await assert.rejects(
    () =>
      updateRecyclerRequestStatus(
        pickupRequestId,
        recycler1,
        { status: RequestStatus.COMPLETED },
        db,
        {},
      ),
    (err: unknown) => (err as { statusCode?: number }).statusCode === 409,
  );

  // SUBMITTED -> UNDER_REVIEW -> ACCEPTED
  await updateRecyclerRequestStatus(
    pickupRequestId,
    recycler1,
    { status: RequestStatus.UNDER_REVIEW, remarks: 'Checking item photos' },
    db,
    {},
  );
  const accepted = await updateRecyclerRequestStatus(
    pickupRequestId,
    recycler1,
    { status: RequestStatus.ACCEPTED, remarks: 'Accepted for Bengaluru North pickup' },
    db,
    {},
  );
  assert.equal(accepted.status, RequestStatus.ACCEPTED);
  // Citizen phone becomes visible once accepted
  assert.equal(accepted.citizen.phone, '+919876500001');

  // Cannot skip scheduling for PICKUP request (ACCEPTED -> RECEIVED blocked 409)
  await assert.rejects(
    () =>
      updateRecyclerRequestStatus(
        pickupRequestId,
        recycler1,
        { status: RequestStatus.RECEIVED },
        db,
        {},
      ),
    (err: unknown) => (err as { statusCode?: number }).statusCode === 409,
  );

  // Schedule pickup (creates PickupSchedule SCHEDULED and moves status to PICKUP_SCHEDULED)
  const scheduled = await scheduleRecyclerPickup(
    pickupRequestId,
    recycler1,
    {
      scheduledDate: '2026-12-28',
      timeSlot: '10:00 AM - 12:00 PM',
      collectorName: 'Ramesh Kumar',
      collectorPhone: '+919988776655',
      vehicleInfo: 'KA-01-EV-2026',
      notes: 'Call on arrival at main gate',
    },
    db,
    {},
  );
  assert.equal(scheduled.request.status, RequestStatus.PICKUP_SCHEDULED);
  assert.equal(scheduled.schedule?.status, ScheduleStatus.SCHEDULED);
  assert.equal(schedules.length, 1);

  // Reschedule pickup updates schedule to RESCHEDULED and records notification
  const rescheduled = await scheduleRecyclerPickup(
    pickupRequestId,
    recycler1,
    {
      scheduledDate: '2026-12-29',
      timeSlot: '02:00 PM - 04:00 PM',
      collectorName: 'Ramesh Kumar',
      collectorPhone: '+919988776655',
    },
    db,
    {},
  );
  assert.equal(rescheduled.schedule?.status, ScheduleStatus.RESCHEDULED);

  // Schedule list query returns partner1's schedule
  const schedulesList = await listRecyclerSchedules(recycler1, { page: 1, limit: 20 }, db);
  assert.equal(schedulesList.schedules.length, 1);
  assert.equal(schedulesList.schedules[0].request.requestNumber, 'ECY-2026-REC01');

  // COLLECTED -> marks PickupSchedule COMPLETED
  const collected = await updateRecyclerRequestStatus(
    pickupRequestId,
    recycler1,
    { status: RequestStatus.COLLECTED, remarks: 'Collected from BMSIT&M main gate' },
    db,
    {},
  );
  assert.equal(collected.status, RequestStatus.COLLECTED);
  assert.equal(collected.pickupSchedule?.status, ScheduleStatus.COMPLETED);

  // RECEIVED -> creates DisposalRecord (HANDED_OVER)
  const received = await updateRecyclerRequestStatus(
    pickupRequestId,
    recycler1,
    {
      status: RequestStatus.RECEIVED,
      remarks: 'Verified physical handover at hub',
      disposalDetails: {
        actualQuantity: 2,
        weightKg: 4.5,
        referenceCode: 'BATCH-BLR-01',
      },
    },
    db,
    {},
  );
  assert.equal(received.status, RequestStatus.RECEIVED);
  assert.equal(disposalRecords.length, 1);
  assert.equal(received.disposalRecord?.actualQuantity, 2);
  assert.equal(received.disposalRecord?.isVerifiedData, true);
  assert.equal(received.disposalRecord?.outcomeStatus, DisposalOutcome.HANDED_OVER);

  // PROCESSING + disposal record note update -> COMPLETED
  await updateRecyclerRequestStatus(
    pickupRequestId,
    recycler1,
    { status: RequestStatus.PROCESSING, remarks: 'Dismantling and RAM/SSD extraction started' },
    db,
    {},
  );
  const recordUpdated = await updateRecyclerDisposalRecord(
    pickupRequestId,
    recycler1,
    {
      actualQuantity: 2,
      weightKg: 4.6,
      processingMethod: 'Component separation & authorised metal recovery',
      processingNotes: 'Motherboards isolated for certified smelter batch',
      outcomeStatus: DisposalOutcome.RECYCLED,
      referenceCode: 'BATCH-BLR-01-A',
    },
    db,
    {},
  );
  assert.equal(recordUpdated.disposalRecord?.referenceCode, 'BATCH-BLR-01-A');

  const completed = await updateRecyclerRequestStatus(
    pickupRequestId,
    recycler1,
    { status: RequestStatus.COMPLETED, remarks: 'Batch logged and completed' },
    db,
    {},
  );
  assert.equal(completed.status, RequestStatus.COMPLETED);
  assert.equal(completed.disposalRecord?.outcomeStatus, DisposalOutcome.RECYCLED);
  assert.ok(statusHistories.some((h) => h.requestId === pickupRequestId && h.toStatus === RequestStatus.COMPLETED));
  assert.ok(notifications.some((n) => n.userId === citizenId && n.title.includes('Disposal Completed')));
});

test('recycler dropoff workflow allows direct handover confirmation and rejects pickup scheduling', async () => {
  const { db } = buildMockDb();
  const recycler1 = makeAuthUser(recycler1UserId, UserRole.RECYCLER, {
    id: partner1Id,
    verificationStatus: VerificationStatus.VERIFIED,
  });

  await updateRecyclerRequestStatus(
    dropoffRequestId,
    recycler1,
    { status: RequestStatus.ACCEPTED, remarks: 'Drop-off slot confirmed' },
    db,
    {},
  );

  // Pickup schedule rejected on DROPOFF request (422 MODE_NOT_SUPPORTED)
  await assert.rejects(
    () =>
      scheduleRecyclerPickup(
        dropoffRequestId,
        recycler1,
        {
          scheduledDate: '2026-12-28',
          timeSlot: '11:00 AM - 01:00 PM',
          collectorName: 'Courier',
          collectorPhone: '+919900112233',
        },
        db,
        {},
      ),
    (err: unknown) =>
      (err as { statusCode?: number; code?: string }).statusCode === 422 &&
      (err as { code?: string }).code === 'MODE_NOT_SUPPORTED',
  );

  // DROPOFF ACCEPTED -> RECEIVED directly
  const received = await updateRecyclerRequestStatus(
    dropoffRequestId,
    recycler1,
    {
      status: RequestStatus.RECEIVED,
      remarks: 'Citizen dropped off battery pack in taped pouch',
      disposalDetails: {
        actualQuantity: 1,
        outcomeStatus: DisposalOutcome.SAFELY_DISPOSED,
      },
    },
    db,
    {},
  );
  assert.equal(received.status, RequestStatus.RECEIVED);
  assert.equal(received.disposalRecord?.actualQuantity, 1);
  assert.equal(received.disposalRecord?.outcomeStatus, DisposalOutcome.SAFELY_DISPOSED);
});
