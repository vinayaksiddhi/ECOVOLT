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
  UserRole,
  VerificationStatus,
  type PrismaClient,
} from '@prisma/client';
import { createAuthenticateMiddleware } from '../src/middleware/auth';
import { errorHandler } from '../src/middleware/errorHandler';
import { createAdminRouter } from '../src/modules/admin/admin.routes';
import {
  createAdminCategory,
  getAdminAnalytics,
  listAdminCategories,
  listAdminDisposalRecords,
  listAdminPartners,
  listAdminRequests,
  listAdminUsers,
  provisionRecyclerAccount,
  updateAdminCategory,
  updateAdminUserStatus,
  verifyAdminPartner,
} from '../src/modules/admin/admin.service';
import type { AuthenticatedUser } from '../src/types/express';

const adminId = '99999999-9999-4999-8999-999999999999';
const citizenId = '11111111-1111-4111-8111-111111111111';
const recyclerUserId = '22222222-2222-4222-8222-222222222201';
const pendingRecyclerUserId = '22222222-2222-4222-8222-222222222202';

const verifiedPartnerId = '33333333-3333-4333-8333-333333333301';
const pendingPartnerId = '33333333-3333-4333-8333-333333333302';

const laptopCatId = '44444444-4444-4444-8444-444444444401';
const batteryCatId = '44444444-4444-4444-8444-444444444409';
const missingCatId = '44444444-4444-4444-8444-444444444499';

function makeAuthUser(id: string, role: UserRole): AuthenticatedUser {
  const now = new Date();
  return {
    id,
    email: `${role.toLowerCase()}@ecycle.test`,
    role,
    isActive: true,
    isDemo: false,
    profile: {
      id: `prof-${id}`,
      userId: id,
      fullName: `${role} User`,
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
  };
}

function buildAdminMockDb(options: { failTransaction?: boolean } = {}) {
  const now = new Date();

  const users = [
    {
      id: adminId,
      email: 'admin@ecycle.test',
      role: UserRole.ADMIN,
      isActive: true,
      isDemo: false,
      createdAt: now,
      updatedAt: now,
      profile: {
        fullName: 'Platform Admin',
        phone: null,
        city: 'Bengaluru',
        state: 'Karnataka',
      },
    },
    {
      id: citizenId,
      email: 'citizen@ecycle.test',
      role: UserRole.CITIZEN,
      isActive: true,
      isDemo: false,
      createdAt: now,
      updatedAt: now,
      profile: {
        fullName: 'Aarav Citizen',
        phone: '+919900001111',
        city: 'Bengaluru',
        state: 'Karnataka',
      },
    },
    {
      id: recyclerUserId,
      email: 'recycler@ecycle.test',
      role: UserRole.RECYCLER,
      isActive: true,
      isDemo: false,
      createdAt: now,
      updatedAt: now,
      profile: {
        fullName: 'GreenCircuit Ops',
        phone: '+918011112222',
        city: 'Bengaluru',
        state: 'Karnataka',
      },
    },
    {
      id: pendingRecyclerUserId,
      email: 'pending@ecycle.test',
      role: UserRole.RECYCLER,
      isActive: true,
      isDemo: true,
      createdAt: now,
      updatedAt: now,
      profile: {
        fullName: 'Pending Partner Ops',
        phone: '+918033334444',
        city: 'Bengaluru',
        state: 'Karnataka',
      },
    },
  ];

  const categories = [
    {
      id: laptopCatId,
      name: 'Laptops',
      slug: 'laptops',
      description: 'Portable personal computers',
      isBatteryCategory: false,
      handlingInstructions: 'Handle carefully.',
      preparationSteps: 'Backup and wipe data.',
      disposalRoute: 'Authorised IT recycler.',
      specialPrecautions: 'Protect lithium pack.',
      isActive: true,
      sortOrder: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: batteryCatId,
      name: 'Batteries & Power Banks',
      slug: 'batteries-power-banks',
      description: 'Rechargeable cells and packs',
      isBatteryCategory: true,
      handlingInstructions: 'Keep dry and isolated.',
      preparationSteps: 'Tape exposed terminals.',
      disposalRoute: 'Authorised battery recycler only.',
      specialPrecautions: 'Fire hazard if punctured.',
      isActive: true,
      sortOrder: 9,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const partners = [
    {
      id: verifiedPartnerId,
      userId: recyclerUserId,
      organizationName: 'GreenCircuit Hub',
      registrationNumber: 'KSPCB-01',
      email: 'recycler@ecycle.test',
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
      operatingHours: 'Mon-Sat 9-6',
      verificationStatus: VerificationStatus.VERIFIED,
      verificationRemarks: 'Verified partner',
      verifiedAt: now,
      verifiedById: adminId,
      isDemo: false,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: pendingPartnerId,
      userId: pendingRecyclerUserId,
      organizationName: 'Kaveri Demo Processors',
      registrationNumber: 'DEMO-03',
      email: 'pending@ecycle.test',
      phone: '+918033334444',
      address: 'Peenya',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560058',
      latitude: 13.02,
      longitude: 77.51,
      serviceAreas: ['Peenya'],
      supportsPickup: false,
      supportsDropoff: true,
      operatingHours: 'Mon-Fri 9-5',
      verificationStatus: VerificationStatus.PENDING,
      verificationRemarks: null as string | null,
      verifiedAt: null as Date | null,
      verifiedById: null as string | null,
      isDemo: true,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const partnerCategories = [
    { id: 'pc-1', partnerId: verifiedPartnerId, categoryId: laptopCatId },
    { id: 'pc-2', partnerId: pendingPartnerId, categoryId: laptopCatId },
  ];

  const requests = [
    {
      id: 'req-1',
      requestNumber: 'ECY-2026-A001',
      userId: citizenId,
      itemId: 'item-1',
      partnerId: verifiedPartnerId,
      collectionMode: CollectionMode.PICKUP,
      preferredDate: new Date('2026-12-20T00:00:00.000Z'),
      status: RequestStatus.COMPLETED,
      createdAt: new Date('2026-12-10T10:00:00.000Z'),
      updatedAt: now,
      item: {
        id: 'item-1',
        itemName: 'ThinkPad X1',
        quantity: 1,
        condition: ItemCondition.NON_WORKING,
        categoryId: laptopCatId,
        category: categories[0],
      },
    },
    {
      id: 'req-2',
      requestNumber: 'ECY-2026-A002',
      userId: citizenId,
      itemId: 'item-2',
      partnerId: verifiedPartnerId,
      collectionMode: CollectionMode.DROPOFF,
      preferredDate: new Date('2026-12-22T00:00:00.000Z'),
      status: RequestStatus.SUBMITTED,
      createdAt: new Date('2026-12-15T10:00:00.000Z'),
      updatedAt: now,
      item: {
        id: 'item-2',
        itemName: 'Power Bank 20000mAh',
        quantity: 1,
        condition: ItemCondition.DAMAGED,
        categoryId: batteryCatId,
        category: categories[1],
      },
    },
  ];

  const disposalRecords = [
    {
      id: 'disp-1',
      requestId: 'req-1',
      partnerId: verifiedPartnerId,
      confirmedById: recyclerUserId,
      handoverConfirmedAt: new Date('2026-12-12T12:00:00.000Z'),
      actualQuantity: 1,
      weightKg: 1.8,
      processingMethod: 'Dismantling',
      processingNotes: 'Completed',
      outcomeStatus: DisposalOutcome.RECYCLED,
      referenceCode: 'MAN-001',
      isVerifiedData: true,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const notifications: Array<{
    id: string;
    userId: string;
    requestId: string | null;
    title: string;
    message: string;
    type: NotificationType;
  }> = [];

  function hydratePartner(p: (typeof partners)[number]) {
    const owner = users.find((u) => u.id === p.userId)!;
    const verifier = p.verifiedById ? users.find((u) => u.id === p.verifiedById) ?? null : null;
    return {
      ...p,
      user: { id: owner.id, email: owner.email, isActive: owner.isActive, profile: owner.profile },
      verifiedBy: verifier
        ? { id: verifier.id, email: verifier.email, profile: verifier.profile }
        : null,
      partnerCategories: partnerCategories
        .filter((pc) => pc.partnerId === p.id)
        .map((pc) => ({ category: categories.find((c) => c.id === pc.categoryId)! })),
      _count: {
        requests: requests.filter((r) => r.partnerId === p.id).length,
        disposalRecords: disposalRecords.filter((d) => d.partnerId === p.id).length,
      },
    };
  }

  const db = {
    user: {
      findMany: async ({
        where = {},
        skip = 0,
        take = 20,
      }: {
        where?: { role?: UserRole; isActive?: boolean };
        skip?: number;
        take?: number;
      }) =>
        users
          .filter((u) => {
            if (where.role && u.role !== where.role) return false;
            if (where.isActive !== undefined && u.isActive !== where.isActive) return false;
            return true;
          })
          .slice(skip, skip + take)
          .map((u) => ({
            ...u,
            partner: partners.find((p) => p.userId === u.id) ?? null,
            _count: { ewasteItems: 0, ewasteRequests: 0 },
          })),
      count: async ({ where = {} }: { where?: { role?: UserRole; isActive?: boolean } }) =>
        users.filter((u) => {
          if (where.role && u.role !== where.role) return false;
          if (where.isActive !== undefined && u.isActive !== where.isActive) return false;
          return true;
        }).length,
      findUnique: async ({ where }: { where: { id?: string; email?: string } }) =>
        users.find(
          (u) => (where.id && u.id === where.id) || (where.email && u.email === where.email),
        ) ?? null,
      findUniqueOrThrow: async ({ where }: { where: { id?: string; email?: string } }) => {
        const found = users.find(
          (u) => (where.id && u.id === where.id) || (where.email && u.email === where.email),
        );
        if (!found) throw new Error('User not found');
        return {
          ...found,
          partner: partners.find((p) => p.userId === found.id) ?? null,
        };
      },
      create: async ({ data }: { data: Record<string, unknown> }) => {
        if (options.failTransaction) throw new Error('Simulated DB failure');
        const created = {
          id: data.id as string,
          email: data.email as string,
          role: data.role as UserRole,
          isActive: true,
          isDemo: false,
          createdAt: new Date(),
          updatedAt: new Date(),
          profile: {
            fullName: '',
            phone: null as string | null,
            city: null as string | null,
            state: null as string | null,
          },
        };
        users.push(created);
        return created;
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
        return {
          ...target,
          partner: partners.find((p) => p.userId === target.id) ?? null,
        };
      },
      groupBy: async () => {
        const counts = new Map<UserRole, number>();
        for (const u of users) counts.set(u.role, (counts.get(u.role) ?? 0) + 1);
        return Array.from(counts.entries()).map(([role, count]) => ({
          role,
          _count: { _all: count },
        }));
      },
    },
    profile: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const u = users.find((x) => x.id === data.userId);
        if (u) {
          u.profile = {
            fullName: data.fullName as string,
            phone: (data.phone as string | null) ?? null,
            city: (data.city as string | null) ?? null,
            state: (data.state as string | null) ?? null,
          };
        }
        return data;
      },
    },
    partner: {
      findMany: async ({
        where = {},
        skip = 0,
        take = 20,
      }: {
        where?: { verificationStatus?: VerificationStatus; isDemo?: boolean };
        skip?: number;
        take?: number;
      }) => {
        if (where && !('select' in where)) {
          return partners
            .filter((p) => {
              if (where.verificationStatus && p.verificationStatus !== where.verificationStatus) {
                return false;
              }
              if (where.isDemo !== undefined && p.isDemo !== where.isDemo) return false;
              return true;
            })
            .slice(skip, skip + take)
            .map(hydratePartner);
        }
        return partners;
      },
      count: async ({ where = {} }: { where?: { verificationStatus?: VerificationStatus; isDemo?: boolean } }) =>
        partners.filter((p) => {
          if (where.verificationStatus && p.verificationStatus !== where.verificationStatus) {
            return false;
          }
          if (where.isDemo !== undefined && p.isDemo !== where.isDemo) return false;
          return true;
        }).length,
      findUnique: async ({ where }: { where: { id: string } }) =>
        partners.find((p) => p.id === where.id) ?? null,
      findUniqueOrThrow: async ({ where }: { where: { id: string } }) => {
        const found = partners.find((p) => p.id === where.id);
        if (!found) throw new Error('Partner not found');
        return hydratePartner(found);
      },
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const created = {
          id: `partner-${partners.length + 1}`,
          userId: data.userId as string,
          organizationName: data.organizationName as string,
          registrationNumber: (data.registrationNumber as string | null) ?? null,
          email: data.email as string,
          phone: data.phone as string,
          address: data.address as string,
          city: data.city as string,
          state: data.state as string,
          postalCode: data.postalCode as string,
          latitude: (data.latitude as number | null) ?? null,
          longitude: (data.longitude as number | null) ?? null,
          serviceAreas: (data.serviceAreas as string[]) ?? [],
          supportsPickup: Boolean(data.supportsPickup),
          supportsDropoff: Boolean(data.supportsDropoff),
          operatingHours: (data.operatingHours as string | null) ?? null,
          verificationStatus: data.verificationStatus as VerificationStatus,
          verificationRemarks: (data.verificationRemarks as string | null) ?? null,
          verifiedAt: (data.verifiedAt as Date | null) ?? null,
          verifiedById: (data.verifiedById as string | null) ?? null,
          isDemo: false,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        partners.push(created);
        return created;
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
      updateMany: async ({
        where,
        data,
      }: {
        where: { userId?: string };
        data: Record<string, unknown>;
      }) => {
        let count = 0;
        for (const p of partners) {
          if (!where.userId || p.userId === where.userId) {
            Object.assign(p, data, { updatedAt: new Date() });
            count += 1;
          }
        }
        return { count };
      },
      groupBy: async () => {
        const counts = new Map<VerificationStatus, number>();
        for (const p of partners) {
          counts.set(p.verificationStatus, (counts.get(p.verificationStatus) ?? 0) + 1);
        }
        return Array.from(counts.entries()).map(([verificationStatus, count]) => ({
          verificationStatus,
          _count: { _all: count },
        }));
      },
    },
    partnerCategory: {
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
    ewasteCategory: {
      count: async ({ where }: { where: { id: { in: string[] }; isActive: boolean } }) =>
        categories.filter((c) => where.id.in.includes(c.id) && c.isActive === where.isActive).length,
      findMany: async () =>
        categories.map((c) => ({
          ...c,
          _count: {
            items: requests.filter((r) => r.item.categoryId === c.id).length,
            partnerCategories: partnerCategories.filter((pc) => pc.categoryId === c.id).length,
          },
        })),
      findFirst: async ({
        where,
      }: {
        where: {
          id?: { not: string };
          OR: Array<{ name?: { equals: string }; slug?: string }>;
        };
      }) =>
        categories.find((c) => {
          if (where.id?.not && c.id === where.id.not) return false;
          return where.OR.some(
            (cond) =>
              (cond.name && c.name.toLowerCase() === cond.name.equals.toLowerCase()) ||
              (cond.slug && c.slug === cond.slug),
          );
        }) ?? null,
      findUnique: async ({ where }: { where: { id: string } }) =>
        categories.find((c) => c.id === where.id) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const created = {
          id: `cat-${categories.length + 1}`,
          name: data.name as string,
          slug: data.slug as string,
          description: data.description as string,
          isBatteryCategory: Boolean(data.isBatteryCategory),
          handlingInstructions: data.handlingInstructions as string,
          preparationSteps: data.preparationSteps as string,
          disposalRoute: data.disposalRoute as string,
          specialPrecautions: data.specialPrecautions as string,
          isActive: data.isActive as boolean,
          sortOrder: data.sortOrder as number,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        categories.push(created);
        return created;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Record<string, unknown>;
      }) => {
        const target = categories.find((c) => c.id === where.id)!;
        Object.assign(target, data, { updatedAt: new Date() });
        return target;
      },
    },
    ewasteRequest: {
      findMany: async ({
        where = {},
        skip = 0,
        take = 20,
      }: {
        where?: { status?: RequestStatus; partnerId?: string };
        skip?: number;
        take?: number;
      }) =>
        requests
          .filter((r) => {
            if (where.status && r.status !== where.status) return false;
            if (where.partnerId && r.partnerId !== where.partnerId) return false;
            return true;
          })
          .slice(skip, skip + take)
          .map((r) => ({
            ...r,
            user: users.find((u) => u.id === r.userId)!,
            partner: partners.find((p) => p.id === r.partnerId)!,
            disposalRecord: disposalRecords.find((d) => d.requestId === r.id) ?? null,
          })),
      count: async ({ where = {} }: { where?: { status?: RequestStatus } }) =>
        requests.filter((r) => !where.status || r.status === where.status).length,
      groupBy: async () => {
        const counts = new Map<RequestStatus, number>();
        for (const r of requests) counts.set(r.status, (counts.get(r.status) ?? 0) + 1);
        return Array.from(counts.entries()).map(([status, count]) => ({
          status,
          _count: { _all: count },
        }));
      },
    },
    disposalRecord: {
      findMany: async () =>
        disposalRecords.map((d) => ({
          ...d,
          request: requests.find((r) => r.id === d.requestId)!,
          partner: partners.find((p) => p.id === d.partnerId)!,
          confirmedBy: users.find((u) => u.id === d.confirmedById)!,
        })),
      count: async ({ where = {} }: { where?: { isVerifiedData?: boolean } }) =>
        disposalRecords.filter(
          (d) => where.isVerifiedData === undefined || d.isVerifiedData === where.isVerifiedData,
        ).length,
    },
    notification: {
      findFirst: async () => null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const entry = {
          id: `notif-${notifications.length + 1}`,
          userId: data.userId as string,
          requestId: (data.requestId as string | null) ?? null,
          title: data.title as string,
          message: data.message as string,
          type: data.type as NotificationType,
        };
        notifications.push(entry);
        return entry;
      },
    },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(db),
  };

  return { db: db as unknown as PrismaClient, users, partners, categories, notifications };
}

test('admin routes enforce strict ADMIN RBAC and block unauthenticated, citizen, and recycler roles', async () => {
  const { db } = buildAdminMockDb();

  const authUsers = new Map<string, AuthenticatedUser>([
    ['admin-tok', makeAuthUser(adminId, UserRole.ADMIN)],
    ['citizen-tok', makeAuthUser(citizenId, UserRole.CITIZEN)],
    ['recycler-tok', makeAuthUser(recyclerUserId, UserRole.RECYCLER)],
  ]);

  const authMw = createAuthenticateMiddleware({
    verifyToken: async (token) => {
      const user = authUsers.get(token);
      if (!user) throw new Error('Invalid token');
      return { id: user.id, email: user.email };
    },
    findUserById: async (id) => Array.from(authUsers.values()).find((u) => u.id === id) ?? null,
  });

  const app = express();
  app.use(express.json());
  app.use(
    '/api/v1/admin',
    createAdminRouter({
      authenticateMiddleware: authMw,
      listUsersFn: (q) => listAdminUsers(q, db),
      getAnalyticsFn: () => getAdminAnalytics(db),
    }),
  );
  app.use(errorHandler);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));

  try {
    const port = (server.address() as { port: number }).port;
    const base = `http://127.0.0.1:${port}/api/v1/admin`;

    assert.equal((await fetch(`${base}/users`)).status, 401);
    assert.equal(
      (await fetch(`${base}/users`, { headers: { Authorization: 'Bearer citizen-tok' } })).status,
      403,
    );
    assert.equal(
      (await fetch(`${base}/analytics`, { headers: { Authorization: 'Bearer recycler-tok' } })).status,
      403,
    );

    const adminRes = await fetch(`${base}/analytics`, {
      headers: { Authorization: 'Bearer admin-tok' },
    });
    assert.equal(adminRes.status, 200);
    const analytics = (await adminRes.json()) as {
      summary: { totalUsers: number; totalRequests: number };
    };
    assert.equal(analytics.summary.totalUsers, 4);
    assert.equal(analytics.summary.totalRequests, 2);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('admin user management prevents self-deactivation and updates user active status', async () => {
  const { db, partners } = buildAdminMockDb();
  const admin = makeAuthUser(adminId, UserRole.ADMIN);

  const list = await listAdminUsers({ page: 1, limit: 20, role: UserRole.CITIZEN }, db);
  assert.equal(list.users.length, 1);

  await assert.rejects(
    () => updateAdminUserStatus(adminId, admin, { isActive: false }, db),
    (err: unknown) =>
      (err as { code?: string; statusCode?: number }).code === 'SELF_DEACTIVATION_FORBIDDEN' &&
      (err as { statusCode?: number }).statusCode === 400,
  );

  const disabled = await updateAdminUserStatus(citizenId, admin, { isActive: false }, db);
  assert.equal(disabled.user.isActive, false);

  await updateAdminUserStatus(recyclerUserId, admin, { isActive: false }, db);
  assert.equal(partners.find((p) => p.userId === recyclerUserId)?.isActive, false);
});

test('admin recycler provisioning validates inputs, rolls back auth invite on DB error, and creates PENDING partner', async () => {
  const admin = makeAuthUser(adminId, UserRole.ADMIN);
  const { db: failingDb } = buildAdminMockDb({ failTransaction: true });

  const deletedAuthIds: string[] = [];
  await assert.rejects(
    () =>
      provisionRecyclerAccount(
        admin,
        {
          email: 'newpartner@ecycle.test',
          fullName: 'New Partner Lead',
          organizationName: 'New Eco Hub',
          phone: '+919900112233',
          address: 'Peenya Industrial Area',
          city: 'Bengaluru',
          state: 'Karnataka',
          postalCode: '560058',
          serviceAreas: ['Peenya'],
          supportsPickup: true,
          supportsDropoff: true,
          categoryIds: [laptopCatId],
        },
        failingDb,
        {
          findAuthUserByEmail: async () => null,
          inviteAuthUser: async () => ({
            id: 'temp-auth-uuid',
            email: 'newpartner@ecycle.test',
            emailConfirmed: false,
            invitedAt: new Date().toISOString(),
          }),
          deleteAuthUser: async (uid) => {
            deletedAuthIds.push(uid);
          },
        },
      ),
  );
  assert.deepEqual(deletedAuthIds, ['temp-auth-uuid']);

  const { db, partners, notifications } = buildAdminMockDb();
  await assert.rejects(
    () =>
      provisionRecyclerAccount(
        admin,
        {
          email: 'badcat@ecycle.test',
          fullName: 'Bad Cat',
          organizationName: 'Bad Cat Hub',
          phone: '+919900112233',
          address: 'Peenya',
          city: 'Bengaluru',
          state: 'Karnataka',
          postalCode: '560058',
          serviceAreas: [],
          supportsPickup: true,
          supportsDropoff: false,
          categoryIds: [missingCatId],
        },
        db,
        {
          findAuthUserByEmail: async () => null,
        },
      ),
    (err: unknown) => (err as { code?: string }).code === 'INVALID_CATEGORY',
  );

  const created = await provisionRecyclerAccount(
    admin,
    {
      email: 'provisioned@ecycle.test',
      fullName: 'Provisioned Coordinator',
      organizationName: 'Yelahanka CleanTech',
      registrationNumber: 'KSPCB-BLR-99',
      phone: '+919900998877',
      address: 'Sector A, Yelahanka',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560064',
      serviceAreas: ['Yelahanka', 'Jakkur'],
      supportsPickup: true,
      supportsDropoff: true,
      categoryIds: [laptopCatId, batteryCatId],
      verificationRemarks: 'Awaiting site & email verification',
    },
    db,
    {
      findAuthUserByEmail: async () => null,
      inviteAuthUser: async () => ({
        id: '88888888-8888-4888-8888-888888888888',
        email: 'provisioned@ecycle.test',
        emailConfirmed: false,
        invitedAt: new Date().toISOString(),
      }),
    },
  );

  assert.equal(partners.length, 3);
  // Recyclers invited by admin ALWAYS start PENDING until explicitly approved
  assert.equal(created.partner.verificationStatus, VerificationStatus.PENDING);
  assert.equal(created.partner.authStatus.onboardingState, 'INVITATION_SENT');
  assert.equal(created.invitationSent, true);
  assert.equal(created.partner.categories.length, 2);
  assert.ok(notifications.some((n) => n.type === NotificationType.PARTNER_VERIFICATION));
});

test('admin partner verification, categories CRUD, audits, and PostgreSQL analytics match persisted data', async () => {
  const { db, notifications } = buildAdminMockDb();
  const admin = makeAuthUser(adminId, UserRole.ADMIN);

  const verified = await verifyAdminPartner(
    pendingPartnerId,
    admin,
    {
      verificationStatus: VerificationStatus.VERIFIED,
      verificationRemarks: 'Documents approved',
    },
    db,
  );
  assert.equal(verified.partner.verificationStatus, VerificationStatus.VERIFIED);
  assert.ok(
    notifications.some(
      (n) => n.userId === pendingRecyclerUserId && n.type === NotificationType.PARTNER_VERIFICATION,
    ),
  );

  const partnersList = await listAdminPartners({ page: 1, limit: 20 }, db);
  assert.equal(partnersList.partners.length, 2);

  // Category creation & duplicate rejection
  await assert.rejects(
    () =>
      createAdminCategory(
        {
          name: 'Laptops',
          slug: 'laptops-dup',
          description: 'Duplicate name test description',
          isBatteryCategory: false,
          handlingInstructions: 'Keep dry and intact.',
          preparationSteps: 'Backup and wipe.',
          disposalRoute: 'Authorised IT recycler.',
          specialPrecautions: 'Handle carefully.',
          isActive: true,
          sortOrder: 5,
        },
        db,
      ),
    (err: unknown) => (err as { code?: string; statusCode?: number }).statusCode === 409,
  );

  const createdCat = await createAdminCategory(
    {
      name: 'Smart Televisions',
      slug: 'smart-televisions',
      description: 'LED, LCD, and OLED display televisions',
      isBatteryCategory: false,
      handlingInstructions: 'Transport upright without pressure on screen glass.',
      preparationSteps: 'Remove remote control batteries separately.',
      disposalRoute: 'Send to display-authorised dismantlers.',
      specialPrecautions: 'Glass panel breakage hazard.',
      isActive: true,
      sortOrder: 11,
    },
    db,
  );
  assert.equal(createdCat.category.slug, 'smart-televisions');

  const toggled = await updateAdminCategory(createdCat.category.id, { isActive: false }, db);
  assert.equal(toggled.category.isActive, false);

  const catList = await listAdminCategories({}, db);
  assert.equal(catList.categories.length, 3);

  const reqAudit = await listAdminRequests({ page: 1, limit: 20 }, db);
  assert.equal(reqAudit.requests.length, 2);

  const dispAudit = await listAdminDisposalRecords({ page: 1, limit: 20 }, db);
  assert.equal(dispAudit.disposalRecords.length, 1);

  const analytics = await getAdminAnalytics(db);
  assert.equal(analytics.summary.totalUsers, 4);
  assert.equal(analytics.summary.totalRequests, 2);
  assert.equal(analytics.summary.completedHandovers, 1);
  assert.equal(analytics.summary.pendingRequests, 1);
  assert.equal(analytics.summary.verifiedPartners, 2);
  assert.equal(analytics.summary.verifiedDisposalRecords, 1);
  assert.equal(analytics.monthlyTrends[0]?.month, '2026-12');
  assert.match(analytics.methodologyNote, /verified PostgreSQL database records/i);
});
