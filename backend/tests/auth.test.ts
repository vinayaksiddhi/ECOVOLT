import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import express from 'express';
import { UserRole } from '@prisma/client';
import {
  createAuthenticateMiddleware,
  createVerifyJwtMiddleware,
  extractBearerToken,
  requireRole,
} from '../src/middleware/auth';
import { AppError, errorHandler } from '../src/middleware/errorHandler';
import { createAuthRouter } from '../src/modules/auth/auth.routes';
import type { AuthenticatedUser } from '../src/types/express';

function makeUser(overrides: Partial<AuthenticatedUser> = {}): AuthenticatedUser {
  const now = new Date();
  return {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'citizen@ecycle.test',
    role: UserRole.CITIZEN,
    isActive: true,
    isDemo: false,
    profile: {
      id: '00000000-0000-4000-8000-000000000010',
      userId: '00000000-0000-4000-8000-000000000001',
      fullName: 'Aarav Citizen',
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
    ...overrides,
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

test('extractBearerToken parses valid and malformed headers', () => {
  assert.equal(
    extractBearerToken({ headers: { authorization: 'Bearer abc.123' } } as express.Request),
    'abc.123',
  );
  assert.equal(
    extractBearerToken({ headers: { authorization: 'Basic xyz' } } as express.Request),
    null,
  );
  assert.equal(extractBearerToken({ headers: {} } as express.Request), null);
});

test('authenticate middleware rejects missing token, unsynced users, and disabled accounts', async () => {
  const users = new Map<string, AuthenticatedUser>([
    ['active-id', makeUser({ id: 'active-id' })],
    ['disabled-id', makeUser({ id: 'disabled-id', isActive: false })],
  ]);

  const authMw = createAuthenticateMiddleware({
    verifyToken: async (token) => {
      if (token === 'valid-active') return { id: 'active-id', email: 'a@test.com' };
      if (token === 'valid-disabled') return { id: 'disabled-id', email: 'd@test.com' };
      if (token === 'valid-unsynced') return { id: 'unsynced-id', email: 'u@test.com' };
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid token');
    },
    findUserById: async (id) => users.get(id) ?? null,
  });

  const app = express();
  app.get('/protected', authMw, (req, res) => {
    res.json({ role: req.authUser?.role });
  });
  app.use(errorHandler);

  await withServer(app, async (baseUrl) => {
    const noAuth = await fetch(`${baseUrl}/protected`);
    assert.equal(noAuth.status, 401);

    const badToken = await fetch(`${baseUrl}/protected`, {
      headers: { Authorization: 'Bearer invalid' },
    });
    assert.equal(badToken.status, 401);

    const unsynced = await fetch(`${baseUrl}/protected`, {
      headers: { Authorization: 'Bearer valid-unsynced' },
    });
    assert.equal(unsynced.status, 401);
    const unsyncedBody = (await unsynced.json()) as { error: { code: string } };
    assert.equal(unsyncedBody.error.code, 'USER_NOT_SYNCED');

    const disabled = await fetch(`${baseUrl}/protected`, {
      headers: { Authorization: 'Bearer valid-disabled' },
    });
    assert.equal(disabled.status, 403);
    const disabledBody = (await disabled.json()) as { error: { code: string } };
    assert.equal(disabledBody.error.code, 'ACCOUNT_DISABLED');

    const ok = await fetch(`${baseUrl}/protected`, {
      headers: { Authorization: 'Bearer valid-active' },
    });
    assert.equal(ok.status, 200);
  });
});

test('requireRole enforces RBAC for CITIZEN, RECYCLER, and ADMIN', async () => {
  const users: Record<string, AuthenticatedUser> = {
    citizen: makeUser({ id: 'citizen', role: UserRole.CITIZEN }),
    recycler: makeUser({ id: 'recycler', role: UserRole.RECYCLER }),
    admin: makeUser({ id: 'admin', role: UserRole.ADMIN }),
  };

  const authMw = createAuthenticateMiddleware({
    verifyToken: async (token) => ({ id: token, email: `${token}@test.com` }),
    findUserById: async (id) => users[id] ?? null,
  });

  const app = express();
  app.get('/admin-only', authMw, requireRole(UserRole.ADMIN), (_req, res) => {
    res.json({ ok: true });
  });
  app.get('/recycler-or-admin', authMw, requireRole(UserRole.RECYCLER, UserRole.ADMIN), (_req, res) => {
    res.json({ ok: true });
  });
  app.use(errorHandler);

  await withServer(app, async (baseUrl) => {
    const citizenAdmin = await fetch(`${baseUrl}/admin-only`, {
      headers: { Authorization: 'Bearer citizen' },
    });
    assert.equal(citizenAdmin.status, 403);

    const recyclerAdmin = await fetch(`${baseUrl}/admin-only`, {
      headers: { Authorization: 'Bearer recycler' },
    });
    assert.equal(recyclerAdmin.status, 403);

    const adminOk = await fetch(`${baseUrl}/admin-only`, {
      headers: { Authorization: 'Bearer admin' },
    });
    assert.equal(adminOk.status, 200);

    const citizenRecycler = await fetch(`${baseUrl}/recycler-or-admin`, {
      headers: { Authorization: 'Bearer citizen' },
    });
    assert.equal(citizenRecycler.status, 403);

    const recyclerOk = await fetch(`${baseUrl}/recycler-or-admin`, {
      headers: { Authorization: 'Bearer recycler' },
    });
    assert.equal(recyclerOk.status, 200);
  });
});

test('auth router prevents role escalation on sync-profile and supports /me and /profile', async () => {
  const citizen = makeUser({ id: 'u1', email: 'u1@test.com', role: UserRole.CITIZEN });

  const verifyJwtMw = createVerifyJwtMiddleware(async () => ({
    id: citizen.id,
    email: citizen.email,
  }));

  const authMw = createAuthenticateMiddleware({
    verifyToken: async () => ({ id: citizen.id, email: citizen.email }),
    findUserById: async () => citizen,
  });

  const app = express();
  app.use(express.json());
  app.use(
    '/api/v1/auth',
    createAuthRouter({
      verifyJwtMiddleware: verifyJwtMw,
      authenticateMiddleware: authMw,
      syncProfile: async (_claims, input) => ({
        ...citizen,
        role: UserRole.CITIZEN,
        profile: citizen.profile ? { ...citizen.profile, fullName: input.fullName } : null,
      }),
      updateProfile: async (_userId, _fallback, input) => ({
        ...citizen.profile!,
        fullName: input.fullName ?? citizen.profile!.fullName,
        city: input.city ?? citizen.profile!.city,
      }),
    }),
  );
  app.use(errorHandler);

  await withServer(app, async (baseUrl) => {
    const escalateAdmin = await fetch(`${baseUrl}/api/v1/auth/sync-profile`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer tok',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ fullName: 'Attacker', role: 'ADMIN' }),
    });
    assert.equal(escalateAdmin.status, 403);

    const escalateRecycler = await fetch(`${baseUrl}/api/v1/auth/sync-profile`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer tok',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ fullName: 'Attacker', role: 'RECYCLER' }),
    });
    assert.equal(escalateRecycler.status, 403);

    const invalidPayload = await fetch(`${baseUrl}/api/v1/auth/sync-profile`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer tok',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ fullName: 'A' }),
    });
    assert.equal(invalidPayload.status, 400);

    const validSync = await fetch(`${baseUrl}/api/v1/auth/sync-profile`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer tok',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ fullName: 'Siddhi Citizen', city: 'Bengaluru' }),
    });
    assert.equal(validSync.status, 201);
    const syncedBody = (await validSync.json()) as { user: AuthenticatedUser };
    assert.equal(syncedBody.user.role, UserRole.CITIZEN);

    const meRes = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: 'Bearer tok' },
    });
    assert.equal(meRes.status, 200);

    const patchRes = await fetch(`${baseUrl}/api/v1/auth/profile`, {
      method: 'PATCH',
      headers: {
        Authorization: 'Bearer tok',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ fullName: 'Updated Name', city: 'Mysuru' }),
    });
    assert.equal(patchRes.status, 200);
    const patchBody = (await patchRes.json()) as { profile: { fullName: string; city: string } };
    assert.equal(patchBody.profile.fullName, 'Updated Name');
    assert.equal(patchBody.profile.city, 'Mysuru');

    const escalatePatch = await fetch(`${baseUrl}/api/v1/auth/profile`, {
      method: 'PATCH',
      headers: {
        Authorization: 'Bearer tok',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ fullName: 'Updated Name', role: 'ADMIN' }),
    });
    assert.equal(escalatePatch.status, 403);

    const disablePatch = await fetch(`${baseUrl}/api/v1/auth/profile`, {
      method: 'PATCH',
      headers: {
        Authorization: 'Bearer tok',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ isActive: false }),
    });
    assert.equal(disablePatch.status, 403);
  });
});
