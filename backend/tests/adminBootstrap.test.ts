import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import express from 'express';
import { UserRole, type PrismaClient } from '@prisma/client';
import { createAuthenticateMiddleware } from '../src/middleware/auth';
import { errorHandler } from '../src/middleware/errorHandler';
import { createAdminRouter } from '../src/modules/admin/admin.routes';
import {
  provisionInitialAdmin,
  provisionSubsequentAdmin,
  type VerifiedSupabaseAuthAccount,
} from '../src/modules/admin/bootstrapAdmin';
import type { AuthenticatedUser } from '../src/types/express';

interface StoredUser {
  id: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  isDemo: boolean;
  partner: { id: string } | null;
}

interface StoredProfile {
  userId: string;
  fullName: string;
  phone: string | null;
  city: string | null;
  state: string | null;
}

function makeMockBootstrapDb(seedUsers: StoredUser[] = []) {
  const users = [...seedUsers];
  const profiles: StoredProfile[] = [];

  const txClient = {
    user: {
      upsert: async (args: {
        where: { id: string };
        update: Partial<StoredUser>;
        create: Omit<StoredUser, 'partner'>;
      }) => {
        const idx = users.findIndex((u) => u.id === args.where.id);
        if (idx >= 0) {
          users[idx] = { ...users[idx], ...args.update };
          return users[idx];
        }
        const created: StoredUser = { ...args.create, partner: null };
        users.push(created);
        return created;
      },
    },
    profile: {
      upsert: async (args: {
        where: { userId: string };
        update: Partial<StoredProfile>;
        create: StoredProfile;
      }) => {
        const idx = profiles.findIndex((p) => p.userId === args.where.userId);
        if (idx >= 0) {
          profiles[idx] = { ...profiles[idx], ...args.update };
          return profiles[idx];
        }
        profiles.push(args.create);
        return args.create;
      },
    },
  };

  const db = {
    users,
    profiles,
    user: {
      count: async (args?: { where?: { role?: UserRole } }) =>
        users.filter((u) => !args?.where?.role || u.role === args.where.role).length,
      findUnique: async (args: { where: { id?: string; email?: string } }) =>
        users.find((u) =>
          args.where.id ? u.id === args.where.id : u.email === args.where.email,
        ) ?? null,
    },
    $transaction: async <T>(fn: (tx: typeof txClient) => Promise<T>): Promise<T> =>
      fn(txClient),
  };

  return db as unknown as PrismaClient & {
    users: StoredUser[];
    profiles: StoredProfile[];
  };
}

function makeActor(id: string, role: UserRole): AuthenticatedUser {
  const now = new Date();
  return {
    id,
    email: `${role.toLowerCase()}@ecovolt.test`,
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

async function withServer(
  app: express.Express,
  run: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Unable to bind test server');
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

test('provisionInitialAdmin creates linked PostgreSQL ADMIN for confirmed Supabase Auth account', async () => {
  const authId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  const db = makeMockBootstrapDb();
  const authUsers = new Map<string, VerifiedSupabaseAuthAccount>([
    ['ops.admin@ecovolt.test', { id: authId, email: 'ops.admin@ecovolt.test', emailConfirmed: true }],
  ]);

  const res = await provisionInitialAdmin(
    { email: '  OPS.Admin@ecovolt.test ', fullName: 'Lead Administrator', city: 'Bengaluru' },
    db,
    { findAuthUserByEmail: async (email) => authUsers.get(email) ?? null },
  );

  assert.equal(res.user.id, authId);
  assert.equal(res.user.email, 'ops.admin@ecovolt.test');
  assert.equal(res.user.role, UserRole.ADMIN);
  assert.equal(res.user.isActive, true);
  assert.equal(db.users[0]?.id, authId);
  assert.equal(db.profiles[0]?.fullName, 'Lead Administrator');
});

test('provisionInitialAdmin refuses one-time bootstrap once an ADMIN already exists', async () => {
  const existingAdminId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  const secondId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
  const db = makeMockBootstrapDb([
    {
      id: existingAdminId,
      email: 'first.admin@ecovolt.test',
      role: UserRole.ADMIN,
      isActive: true,
      isDemo: false,
      partner: null,
    },
  ]);

  await assert.rejects(
    () =>
      provisionInitialAdmin(
        { email: 'second.admin@ecovolt.test', fullName: 'Second Admin' },
        db,
        {
          findAuthUserByEmail: async () => ({
            id: secondId,
            email: 'second.admin@ecovolt.test',
            emailConfirmed: true,
          }),
        },
      ),
    (err: unknown) => (err as { code?: string }).code === 'INITIAL_ADMIN_ALREADY_EXISTS',
  );
});

test('provisionInitialAdmin blocks unconfirmed email, missing auth account, demo user, and linked recycler', async () => {
  const db = makeMockBootstrapDb([
    {
      id: 'demo-user-1',
      email: 'demo@ecovolt.test',
      role: UserRole.CITIZEN,
      isActive: true,
      isDemo: true,
      partner: null,
    },
    {
      id: 'recycler-user-1',
      email: 'partner@ecovolt.test',
      role: UserRole.RECYCLER,
      isActive: true,
      isDemo: false,
      partner: { id: 'partner-org-1' },
    },
  ]);

  await assert.rejects(
    () =>
      provisionInitialAdmin(
        { email: 'missing@ecovolt.test', fullName: 'Missing Auth' },
        db,
        { findAuthUserByEmail: async () => null },
      ),
    (err: unknown) => (err as { code?: string }).code === 'AUTH_USER_NOT_FOUND',
  );

  await assert.rejects(
    () =>
      provisionInitialAdmin(
        { email: 'unconfirmed@ecovolt.test', fullName: 'Pending Verification' },
        db,
        {
          findAuthUserByEmail: async () => ({
            id: 'unconf-1',
            email: 'unconfirmed@ecovolt.test',
            emailConfirmed: false,
          }),
        },
      ),
    (err: unknown) => (err as { code?: string }).code === 'EMAIL_NOT_CONFIRMED',
  );

  await assert.rejects(
    () =>
      provisionInitialAdmin(
        { email: 'demo@ecovolt.test', fullName: 'Demo User' },
        db,
        {
          findAuthUserByEmail: async () => ({
            id: 'demo-user-1',
            email: 'demo@ecovolt.test',
            emailConfirmed: true,
          }),
        },
      ),
    (err: unknown) => (err as { code?: string }).code === 'DEMO_USER_FORBIDDEN',
  );

  await assert.rejects(
    () =>
      provisionInitialAdmin(
        { email: 'partner@ecovolt.test', fullName: 'Partner User' },
        db,
        {
          findAuthUserByEmail: async () => ({
            id: 'recycler-user-1',
            email: 'partner@ecovolt.test',
            emailConfirmed: true,
          }),
        },
      ),
    (err: unknown) => (err as { code?: string }).code === 'PARTNER_USER_CONFLICT',
  );
});

test('POST /api/v1/admin/admins permits only authenticated ADMIN and blocks CITIZEN and RECYCLER', async () => {
  const adminUser = makeActor('admin-1', UserRole.ADMIN);
  const citizenUser = makeActor('cit-1', UserRole.CITIZEN);
  const recyclerUser = makeActor('rec-1', UserRole.RECYCLER);

  const db = makeMockBootstrapDb([
    {
      id: adminUser.id,
      email: adminUser.email,
      role: UserRole.ADMIN,
      isActive: true,
      isDemo: false,
      partner: null,
    },
  ]);

  const authMw = createAuthenticateMiddleware({
    verifyToken: async (token) => ({ id: token, email: `${token}@ecovolt.test` }),
    findUserById: async (id) => {
      if (id === 'admin-token') return adminUser;
      if (id === 'citizen-token') return citizenUser;
      if (id === 'recycler-token') return recyclerUser;
      return null;
    },
  });

  const app = express();
  app.use(express.json());
  app.use(
    '/api/v1/admin',
    createAdminRouter({
      authenticateMiddleware: authMw,
      provisionAdminFn: (input) =>
        provisionSubsequentAdmin(input, db, {
          findAuthUserByEmail: async (email) => ({
            id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
            email,
            emailConfirmed: email !== 'unverified@ecovolt.test',
          }),
        }),
    }),
  );
  app.use(errorHandler);

  await withServer(app, async (baseUrl) => {
    const noAuth = await fetch(`${baseUrl}/api/v1/admin/admins`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'co.admin@ecovolt.test', fullName: 'Co Admin' }),
    });
    assert.equal(noAuth.status, 401);

    const citizenRes = await fetch(`${baseUrl}/api/v1/admin/admins`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer citizen-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email: 'co.admin@ecovolt.test', fullName: 'Co Admin' }),
    });
    assert.equal(citizenRes.status, 403);

    const recyclerRes = await fetch(`${baseUrl}/api/v1/admin/admins`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer recycler-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email: 'co.admin@ecovolt.test', fullName: 'Co Admin' }),
    });
    assert.equal(recyclerRes.status, 403);

    const unconfirmedAdminRes = await fetch(`${baseUrl}/api/v1/admin/admins`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer admin-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email: 'unverified@ecovolt.test', fullName: 'Unverified Admin' }),
    });
    assert.equal(unconfirmedAdminRes.status, 403);

    const okRes = await fetch(`${baseUrl}/api/v1/admin/admins`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer admin-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email: 'co.admin@ecovolt.test', fullName: 'Co Admin' }),
    });
    assert.equal(okRes.status, 201);
    const body = (await okRes.json()) as { user: { role: string; id: string } };
    assert.equal(body.user.role, 'ADMIN');
    assert.equal(body.user.id, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2');
  });
});
