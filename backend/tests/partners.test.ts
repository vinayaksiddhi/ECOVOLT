import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import express from 'express';
import { VerificationStatus } from '@prisma/client';
import { AppError, errorHandler } from '../src/middleware/errorHandler';
import { createPartnersRouter } from '../src/modules/partners/partners.routes';
import {
  toPublicPartnerDto,
  type PublicPartnerDto,
} from '../src/modules/partners/partners.service';

const verifiedPartnerId = '22222222-2222-4222-8222-222222222101';
const pendingPartnerId = '22222222-2222-4222-8222-222222222103';

const sampleVerified: PublicPartnerDto = toPublicPartnerDto({
  id: verifiedPartnerId,
  organizationName: 'GreenCircuit North Collection Hub (Demo)',
  registrationNumber: 'DEMO-REF-BLR-001',
  email: 'demo.recycler.north@ecycle.example',
  phone: '+918000000101',
  address: 'Plot 14, Yelahanka',
  city: 'Bengaluru',
  state: 'Karnataka',
  postalCode: '560064',
  latitude: 13.1007,
  longitude: 77.5963,
  serviceAreas: ['Yelahanka', 'Hebbal'],
  supportsPickup: true,
  supportsDropoff: true,
  operatingHours: 'Mon-Sat, 9:30 AM - 6:00 PM',
  verificationStatus: VerificationStatus.VERIFIED,
  isDemo: true,
  isActive: true,
  partnerCategories: [
    {
      category: {
        id: '33333333-3333-4333-8333-333333333301',
        name: 'Batteries & Power Banks',
        slug: 'batteries-power-banks',
        isBatteryCategory: true,
      },
    },
  ],
});

const samplePending: PublicPartnerDto = toPublicPartnerDto({
  id: pendingPartnerId,
  organizationName: 'Kaveri E-Scrap Processors (Demo Pending)',
  registrationNumber: 'PRIVATE-REG-003',
  email: 'private.pending@ecycle.example',
  phone: '+918000000103',
  address: 'Peenya 2nd Stage',
  city: 'Bengaluru',
  state: 'Karnataka',
  postalCode: '560058',
  latitude: null,
  longitude: null,
  serviceAreas: ['Peenya'],
  supportsPickup: true,
  supportsDropoff: false,
  operatingHours: 'Mon-Fri',
  verificationStatus: VerificationStatus.PENDING,
  isDemo: true,
  isActive: true,
  partnerCategories: [],
});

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

function createTestApp() {
  const app = express();
  const all = [sampleVerified, samplePending];

  app.use(
    '/api/v1/partners',
    createPartnersRouter({
      listPartnersFn: async (query) => {
        const filtered = all.filter((p) => {
          if (query.verifiedOnly && !p.isVerified) return false;
          if (query.includeDemo === false && p.isDemo) return false;
          if (query.pickup && !p.supportsPickup) return false;
          if (query.dropoff && !p.supportsDropoff) return false;
          if (query.categoryId && !p.categories.some((c) => c.id === query.categoryId)) return false;
          if (
            query.search &&
            !p.organizationName.toLowerCase().includes(query.search.toLowerCase()) &&
            !p.city.toLowerCase().includes(query.search.toLowerCase())
          ) {
            return false;
          }
          return true;
        });
        return {
          partners: filtered,
          pagination: {
            page: query.page,
            limit: query.limit,
            total: filtered.length,
            totalPages: Math.max(1, Math.ceil(filtered.length / query.limit)),
          },
        };
      },
      getPartnerByIdFn: async (id) => {
        const found = all.find((p) => p.id === id);
        if (!found) throw new AppError(404, 'PARTNER_NOT_FOUND', 'Recycler partner not found.');
        return found;
      },
    }),
  );
  app.use(errorHandler);
  return app;
}

test('toPublicPartnerDto hides contact & registration details for unverified partners', () => {
  assert.equal(sampleVerified.isVerified, true);
  assert.equal(sampleVerified.isEligibleForCollection, true);
  assert.equal(sampleVerified.email, 'demo.recycler.north@ecycle.example');

  assert.equal(samplePending.isVerified, false);
  assert.equal(samplePending.isEligibleForCollection, false);
  assert.equal(samplePending.email, null);
  assert.equal(samplePending.phone, null);
  assert.equal(samplePending.registrationNumber, null);
  assert.equal('userId' in sampleVerified, false);
  assert.equal('verifiedById' in sampleVerified, false);
});

test('GET /api/v1/partners enforces filters, pagination, and query validation', async () => {
  await withServer(createTestApp(), async (baseUrl) => {
    const defaultRes = await fetch(`${baseUrl}/api/v1/partners`);
    assert.equal(defaultRes.status, 200);
    const defaultBody = (await defaultRes.json()) as {
      partners: PublicPartnerDto[];
      pagination: { total: number };
    };
    assert.equal(defaultBody.partners.length, 1);
    assert.equal(defaultBody.partners[0].isVerified, true);

    const includePendingRes = await fetch(`${baseUrl}/api/v1/partners?verifiedOnly=false`);
    assert.equal(includePendingRes.status, 200);
    const includePendingBody = (await includePendingRes.json()) as { partners: PublicPartnerDto[] };
    assert.equal(includePendingBody.partners.length, 2);

    const noDemoRes = await fetch(`${baseUrl}/api/v1/partners?includeDemo=false`);
    assert.equal(noDemoRes.status, 200);
    const noDemoBody = (await noDemoRes.json()) as { partners: PublicPartnerDto[] };
    assert.equal(noDemoBody.partners.length, 0);

    const invalidCatRes = await fetch(`${baseUrl}/api/v1/partners?categoryId=not-a-uuid`);
    assert.equal(invalidCatRes.status, 400);
  });
});

test('GET /api/v1/partners/:id validates UUID, returns partner, and handles 404', async () => {
  await withServer(createTestApp(), async (baseUrl) => {
    const okRes = await fetch(`${baseUrl}/api/v1/partners/${verifiedPartnerId}`);
    assert.equal(okRes.status, 200);
    const okBody = (await okRes.json()) as { partner: PublicPartnerDto };
    assert.equal(okBody.partner.id, verifiedPartnerId);

    const missingRes = await fetch(
      `${baseUrl}/api/v1/partners/99999999-9999-4999-8999-999999999999`,
    );
    assert.equal(missingRes.status, 404);

    const badUuidRes = await fetch(`${baseUrl}/api/v1/partners/not-a-uuid`);
    assert.equal(badUuidRes.status, 400);
  });
});
