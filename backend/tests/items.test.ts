import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import express from 'express';
import { ItemCondition, UserRole, type PrismaClient } from '@prisma/client';
import { createAuthenticateMiddleware } from '../src/middleware/auth';
import { errorHandler } from '../src/middleware/errorHandler';
import { createItemsRouter } from '../src/modules/items/items.routes';
import {
  createCitizenItem,
  deleteCitizenItem,
  getCitizenItemById,
  listCitizenItems,
} from '../src/modules/items/items.service';
import type { AuthenticatedUser } from '../src/types/express';

const citizen1Id = '11111111-1111-4111-8111-111111111111';
const citizen2Id = '22222222-2222-4222-8222-222222222222';
const recyclerId = '33333333-3333-4333-8333-333333333333';
const categoryId = '44444444-4444-4444-8444-444444444444';
const itemId1 = '55555555-5555-4555-8555-555555555551';
const itemIdInUse = '55555555-5555-4555-8555-555555555552';

function makeAuthUser(id: string, role: UserRole): AuthenticatedUser {
  const now = new Date();
  return {
    id,
    email: `${id}@ecycle.test`,
    role,
    isActive: true,
    isDemo: false,
    profile: {
      id: 'p1',
      userId: id,
      fullName: 'Citizen User',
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
  const now = new Date();
  const records = new Map<
    string,
    {
      id: string;
      userId: string;
      categoryId: string;
      itemName: string;
      quantity: number;
      description: string;
      condition: ItemCondition;
      imagePath: string | null;
      imageUrl: string | null;
      approxAddress: string;
      latitude: number | null;
      longitude: number | null;
      createdAt: Date;
      updatedAt: Date;
      requestsCount: number;
    }
  >();

  records.set(itemIdInUse, {
    id: itemIdInUse,
    userId: citizen1Id,
    categoryId,
    itemName: 'Linked Laptop',
    quantity: 1,
    description: 'Has active disposal request',
    condition: ItemCondition.NON_WORKING,
    imagePath: null,
    imageUrl: null,
    approxAddress: 'Yelahanka, Bengaluru',
    latitude: null,
    longitude: null,
    createdAt: now,
    updatedAt: now,
    requestsCount: 1,
  });

  let counter = 1;
  const toSelected = (r: NonNullable<ReturnType<typeof records.get>>) => ({
    ...r,
    category: {
      id: categoryId,
      name: 'Laptops',
      slug: 'laptops',
      isBatteryCategory: false,
    },
    _count: { requests: r.requestsCount },
  });

  const db = {
    ewasteCategory: {
      findFirst: async ({ where }: { where: { id: string; isActive: boolean } }) =>
        where.id === categoryId ? { id: categoryId } : null,
    },
    ewasteItem: {
      findMany: async ({ where }: { where: { userId: string; categoryId?: string } }) =>
        Array.from(records.values())
          .filter(
            (r) => r.userId === where.userId && (!where.categoryId || r.categoryId === where.categoryId),
          )
          .map(toSelected),
      count: async ({ where }: { where: { userId: string; categoryId?: string } }) =>
        Array.from(records.values()).filter(
          (r) => r.userId === where.userId && (!where.categoryId || r.categoryId === where.categoryId),
        ).length,
      create: async ({
        data,
      }: {
        data: {
          userId: string;
          categoryId: string;
          itemName: string;
          quantity: number;
          description: string;
          condition: ItemCondition;
          imagePath: string | null;
          imageUrl: string | null;
          approxAddress: string;
          latitude: number | null;
          longitude: number | null;
        };
      }) => {
        const id = counter === 1 ? itemId1 : `55555555-5555-4555-8555-55555555559${counter}`;
        counter += 1;
        const row = {
          id,
          ...data,
          createdAt: new Date(),
          updatedAt: new Date(),
          requestsCount: 0,
        };
        records.set(id, row);
        return toSelected(row);
      },
      findUnique: async ({ where }: { where: { id: string } }) => {
        const found = records.get(where.id);
        return found ? toSelected(found) : null;
      },
      delete: async ({ where }: { where: { id: string } }) => {
        records.delete(where.id);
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

test('items API enforces auth, role, validation, ownership, signed URL hydration, and delete rules', async () => {
  const fakeDb = makeFakePrisma();
  const storageOps = {
    createSignedUrl: async (_b: string, p: string) => `https://signed.example/${p}?token=1h`,
    removeObject: async () => {},
  };

  const users: Record<string, AuthenticatedUser> = {
    citizen1: makeAuthUser(citizen1Id, UserRole.CITIZEN),
    citizen2: makeAuthUser(citizen2Id, UserRole.CITIZEN),
    recycler: makeAuthUser(recyclerId, UserRole.RECYCLER),
  };

  const authMw = createAuthenticateMiddleware({
    verifyToken: async (tok) => ({ id: tok, email: `${tok}@ecycle.test` }),
    findUserById: async (id) => users[id] ?? null,
  });

  const app = express();
  app.use(express.json());
  app.use(
    '/api/v1/items',
    createItemsRouter({
      authenticateMiddleware: authMw,
      listItemsFn: (uid, q) => listCitizenItems(uid, q, fakeDb, storageOps),
      createItemFn: (uid, input) => createCitizenItem(uid, input, fakeDb, storageOps),
      getItemByIdFn: (uid, id) => getCitizenItemById(uid, id, fakeDb, storageOps),
      deleteItemFn: (uid, id) => deleteCitizenItem(uid, id, fakeDb, storageOps),
    }),
  );
  app.use(errorHandler);

  await withServer(app, async (baseUrl) => {
    const unauth = await fetch(`${baseUrl}/api/v1/items`);
    assert.equal(unauth.status, 401);

    const recyclerBlocked = await fetch(`${baseUrl}/api/v1/items`, {
      headers: { Authorization: 'Bearer recycler' },
    });
    assert.equal(recyclerBlocked.status, 403);

    // Invalid payload (missing longitude when latitude provided)
    const badCoords = await fetch(`${baseUrl}/api/v1/items`, {
      method: 'POST',
      headers: { Authorization: 'Bearer citizen1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        categoryId,
        itemName: 'Old Dell',
        quantity: 1,
        description: 'Broken hinge and dead cell',
        condition: 'NON_WORKING',
        approxAddress: 'Yelahanka',
        latitude: 13.1,
      }),
    });
    assert.equal(badCoords.status, 400);

    // Unknown category -> 404
    const badCat = await fetch(`${baseUrl}/api/v1/items`, {
      method: 'POST',
      headers: { Authorization: 'Bearer citizen1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        categoryId: '99999999-9999-4999-8999-999999999999',
        itemName: 'Old Dell',
        quantity: 1,
        description: 'Broken hinge and dead cell',
        condition: 'NON_WORKING',
        approxAddress: 'Yelahanka',
      }),
    });
    assert.equal(badCat.status, 404);

    // Attempting to attach another citizen's imagePath -> 403
    const foreignImage = await fetch(`${baseUrl}/api/v1/items`, {
      method: 'POST',
      headers: { Authorization: 'Bearer citizen1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        categoryId,
        itemName: 'Old Dell',
        quantity: 1,
        description: 'Broken hinge and dead cell',
        condition: 'NON_WORKING',
        imagePath: `items/${citizen2Id}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png`,
        approxAddress: 'Yelahanka',
      }),
    });
    assert.equal(foreignImage.status, 403);

    // Valid item creation with owned imagePath
    const ownedPath = `items/${citizen1Id}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png`;
    const createdRes = await fetch(`${baseUrl}/api/v1/items`, {
      method: 'POST',
      headers: { Authorization: 'Bearer citizen1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        categoryId,
        itemName: 'Dell Latitude E7470',
        quantity: 1,
        description: 'Screen intact, dead battery',
        condition: 'NON_WORKING',
        imagePath: ownedPath,
        approxAddress: 'Yelahanka, Bengaluru',
        latitude: 13.1007,
        longitude: 77.5963,
      }),
    });
    assert.equal(createdRes.status, 201);
    const createdBody = (await createdRes.json()) as {
      item: { id: string; imagePath: string; imageUrl: string };
    };
    assert.equal(createdBody.item.imagePath, ownedPath);
    assert.ok(createdBody.item.imageUrl.includes('?token=1h'));

    // Cross-user GET /:id -> 403
    const crossGet = await fetch(`${baseUrl}/api/v1/items/${createdBody.item.id}`, {
      headers: { Authorization: 'Bearer citizen2' },
    });
    assert.equal(crossGet.status, 403);

    // Cross-user DELETE /:id -> 403
    const crossDel = await fetch(`${baseUrl}/api/v1/items/${createdBody.item.id}`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer citizen2' },
    });
    assert.equal(crossDel.status, 403);

    // Deleting item linked to a request -> 409
    const inUseDel = await fetch(`${baseUrl}/api/v1/items/${itemIdInUse}`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer citizen1' },
    });
    assert.equal(inUseDel.status, 409);

    // Owner GET list & DELETE unlinked item -> 200 / 204
    const listRes = await fetch(`${baseUrl}/api/v1/items`, {
      headers: { Authorization: 'Bearer citizen1' },
    });
    assert.equal(listRes.status, 200);
    const listBody = (await listRes.json()) as { items: unknown[]; pagination: { total: number } };
    assert.equal(listBody.pagination.total, 2);

    const delOk = await fetch(`${baseUrl}/api/v1/items/${createdBody.item.id}`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer citizen1' },
    });
    assert.equal(delOk.status, 204);
  });
});
