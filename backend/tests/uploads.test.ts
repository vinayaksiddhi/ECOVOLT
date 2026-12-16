import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import express from 'express';
import { UserRole } from '@prisma/client';
import { createAuthenticateMiddleware } from '../src/middleware/auth';
import { errorHandler } from '../src/middleware/errorHandler';
import { createUploadsRouter } from '../src/modules/uploads/uploads.routes';
import {
  buildSafeItemImagePath,
  detectVerifiedImageType,
  isSafeOwnedImagePath,
  MAX_IMAGE_SIZE_BYTES,
  uploadValidatedItemImage,
} from '../src/modules/uploads/uploads.service';
import type { AuthenticatedUser } from '../src/types/express';

const citizenId = '11111111-1111-4111-8111-111111111111';
const recyclerId = '22222222-2222-4222-8222-222222222222';

function makeAuthUser(id: string, role: UserRole): AuthenticatedUser {
  const now = new Date();
  return {
    id,
    email: `${role.toLowerCase()}@ecycle.test`,
    role,
    isActive: true,
    isDemo: false,
    profile: {
      id: 'prof-1',
      userId: id,
      fullName: 'Test User',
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

const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const VALID_JPG = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);
const VALID_WEBP = Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.from([0x24, 0x00, 0x00, 0x00]),
  Buffer.from('WEBP'),
  Buffer.from([0x56, 0x50, 0x38, 0x20]),
]);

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

test('detectVerifiedImageType identifies JPG, PNG, WEBP and rejects disguised payloads', () => {
  assert.deepEqual(detectVerifiedImageType(VALID_PNG), { mimeType: 'image/png', ext: 'png' });
  assert.deepEqual(detectVerifiedImageType(VALID_JPG), { mimeType: 'image/jpeg', ext: 'jpg' });
  assert.deepEqual(detectVerifiedImageType(VALID_WEBP), { mimeType: 'image/webp', ext: 'webp' });
  assert.equal(detectVerifiedImageType(Buffer.from('<html><script>alert(1)</script></html>')), null);
  assert.equal(detectVerifiedImageType(Buffer.from('MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00')), null);
});

test('isSafeOwnedImagePath prevents path traversal and enforces user ownership', () => {
  const safePath = buildSafeItemImagePath(citizenId, 'png');
  assert.equal(isSafeOwnedImagePath(safePath, citizenId), true);
  assert.equal(isSafeOwnedImagePath(safePath, recyclerId), false);
  assert.equal(isSafeOwnedImagePath(`items/${citizenId}/../${recyclerId}/a.png`, citizenId), false);
  assert.equal(isSafeOwnedImagePath(`/items/${citizenId}/file.png`, citizenId), false);
  assert.equal(isSafeOwnedImagePath(`items\\${citizenId}\\file.png`, citizenId), false);
  assert.equal(isSafeOwnedImagePath(`items/${citizenId}/script.html`, citizenId), false);
});

test('POST /api/v1/uploads/item-image enforces auth, file size, magic bytes, and returns signed URL', async () => {
  const users: Record<string, AuthenticatedUser> = {
    citizen: makeAuthUser(citizenId, UserRole.CITIZEN),
    recycler: makeAuthUser(recyclerId, UserRole.RECYCLER),
  };

  const authMw = createAuthenticateMiddleware({
    verifyToken: async (tok) => ({ id: tok, email: `${tok}@ecycle.test` }),
    findUserById: async (id) => users[id] ?? null,
  });

  const app = express();
  app.use(
    '/api/v1/uploads',
    createUploadsRouter({
      authenticateMiddleware: authMw,
      uploadImageFn: (userId, file) =>
        uploadValidatedItemImage(userId, file, {
          ensureBucket: async () => {},
          uploadObject: async () => {},
          createSignedUrl: async (_bucket, objPath) =>
            `https://signed.example.local/${objPath}?token=short-lived`,
        }),
    }),
  );
  app.use(errorHandler);

  await withServer(app, async (baseUrl) => {
    const unauth = await fetch(`${baseUrl}/api/v1/uploads/item-image`, { method: 'POST' });
    assert.equal(unauth.status, 401);

    const wrongRole = await fetch(`${baseUrl}/api/v1/uploads/item-image`, {
      method: 'POST',
      headers: { Authorization: 'Bearer recycler' },
    });
    assert.equal(wrongRole.status, 403);

    const missingFile = await fetch(`${baseUrl}/api/v1/uploads/item-image`, {
      method: 'POST',
      headers: { Authorization: 'Bearer citizen' },
    });
    assert.equal(missingFile.status, 400);

    // Spoofed HTML file claiming image/jpeg and .jpg filename
    const spoofForm = new FormData();
    spoofForm.append(
      'image',
      new Blob([Buffer.from('<html>not an image payload</html>')], { type: 'image/jpeg' }),
      '../../evil.jpg',
    );
    const spoofRes = await fetch(`${baseUrl}/api/v1/uploads/item-image`, {
      method: 'POST',
      headers: { Authorization: 'Bearer citizen' },
      body: spoofForm,
    });
    assert.equal(spoofRes.status, 415);

    // Oversized file > 5 MB
    const bigBuf = Buffer.alloc(MAX_IMAGE_SIZE_BYTES + 100, 0xaa);
    VALID_PNG.copy(bigBuf, 0);
    const bigForm = new FormData();
    bigForm.append('image', new Blob([bigBuf], { type: 'image/png' }), 'big.png');
    const bigRes = await fetch(`${baseUrl}/api/v1/uploads/item-image`, {
      method: 'POST',
      headers: { Authorization: 'Bearer citizen' },
      body: bigForm,
    });
    assert.equal(bigRes.status, 413);

    // Valid PNG upload with unsafe filename ignored by server
    const okForm = new FormData();
    okForm.append('image', new Blob([VALID_PNG], { type: 'image/png' }), '../../../laptop.png');
    const okRes = await fetch(`${baseUrl}/api/v1/uploads/item-image`, {
      method: 'POST',
      headers: { Authorization: 'Bearer citizen' },
      body: okForm,
    });
    assert.equal(okRes.status, 201);
    const okBody = (await okRes.json()) as {
      imagePath: string;
      imageUrl: string;
      mimeType: string;
    };
    assert.equal(isSafeOwnedImagePath(okBody.imagePath, citizenId), true);
    assert.equal(okBody.mimeType, 'image/png');
    assert.ok(okBody.imageUrl.includes('?token=short-lived'));
  });
});
