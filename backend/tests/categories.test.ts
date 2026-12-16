import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import express from 'express';
import { AppError, errorHandler } from '../src/middleware/errorHandler';
import { createCategoriesRouter } from '../src/modules/categories/categories.routes';
import type { CategoryWithPartnerCount } from '../src/modules/categories/categories.service';

const sampleCategories: CategoryWithPartnerCount[] = [
  {
    id: 'cat-1',
    name: 'Laptops',
    slug: 'laptops',
    description: 'Portable personal computers.',
    isBatteryCategory: false,
    handlingInstructions: 'Keep dry and intact.',
    preparationSteps: 'Wipe drive.',
    disposalRoute: 'Verified recycler.',
    specialPrecautions: 'Flag swollen battery.',
    isActive: true,
    sortOrder: 1,
    verifiedPartnerCount: 2,
  },
  {
    id: 'cat-9',
    name: 'Batteries & Power Banks',
    slug: 'batteries-power-banks',
    description: 'Portable power banks and lithium-ion cells.',
    isBatteryCategory: true,
    handlingInstructions: 'Keep separated from general e-waste.',
    preparationSteps: 'Tape exposed terminals.',
    disposalRoute: 'Authorised battery collection only.',
    specialPrecautions: 'Thermal/fire hazard if damaged.',
    isActive: true,
    sortOrder: 9,
    verifiedPartnerCount: 1,
  },
];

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
  app.use(
    '/api/v1/categories',
    createCategoriesRouter({
      listCategoriesFn: async (query) => {
        return sampleCategories.filter((cat) => {
          if (query.activeOnly && !cat.isActive) return false;
          if (query.batteryOnly !== undefined && cat.isBatteryCategory !== query.batteryOnly) {
            return false;
          }
          if (
            query.search &&
            !cat.name.toLowerCase().includes(query.search.toLowerCase()) &&
            !cat.description.toLowerCase().includes(query.search.toLowerCase())
          ) {
            return false;
          }
          return true;
        });
      },
      getCategoryBySlugFn: async (slug) => {
        const found = sampleCategories.find((c) => c.slug === slug);
        if (!found) {
          throw new AppError(404, 'CATEGORY_NOT_FOUND', `Category '${slug}' was not found.`);
        }
        return found;
      },
    }),
  );
  app.use(errorHandler);
  return app;
}

test('GET /api/v1/categories supports filtering and validates query params', async () => {
  await withServer(createTestApp(), async (baseUrl) => {
    const allRes = await fetch(`${baseUrl}/api/v1/categories`);
    assert.equal(allRes.status, 200);
    const allBody = (await allRes.json()) as { categories: CategoryWithPartnerCount[] };
    assert.equal(allBody.categories.length, 2);

    const batteryRes = await fetch(`${baseUrl}/api/v1/categories?batteryOnly=true`);
    assert.equal(batteryRes.status, 200);
    const batteryBody = (await batteryRes.json()) as { categories: CategoryWithPartnerCount[] };
    assert.equal(batteryBody.categories.length, 1);
    assert.equal(batteryBody.categories[0].isBatteryCategory, true);

    const searchRes = await fetch(`${baseUrl}/api/v1/categories?search=laptop`);
    assert.equal(searchRes.status, 200);
    const searchBody = (await searchRes.json()) as { categories: CategoryWithPartnerCount[] };
    assert.equal(searchBody.categories.length, 1);
    assert.equal(searchBody.categories[0].slug, 'laptops');

    const badQuery = await fetch(`${baseUrl}/api/v1/categories?activeOnly=invalid`);
    assert.equal(badQuery.status, 400);
    const badBody = (await badQuery.json()) as { error: { code: string } };
    assert.equal(badBody.error.code, 'VALIDATION_ERROR');
  });
});

test('GET /api/v1/categories/:slug returns category, 404 for missing, and 400 for invalid slug', async () => {
  await withServer(createTestApp(), async (baseUrl) => {
    const okRes = await fetch(`${baseUrl}/api/v1/categories/batteries-power-banks`);
    assert.equal(okRes.status, 200);
    const okBody = (await okRes.json()) as { category: CategoryWithPartnerCount };
    assert.equal(okBody.category.isBatteryCategory, true);

    const missingRes = await fetch(`${baseUrl}/api/v1/categories/non-existent-slug`);
    assert.equal(missingRes.status, 404);
    const missingBody = (await missingRes.json()) as { error: { code: string } };
    assert.equal(missingBody.error.code, 'CATEGORY_NOT_FOUND');

    const invalidSlugRes = await fetch(`${baseUrl}/api/v1/categories/invalid_slug!`);
    assert.equal(invalidSlugRes.status, 400);
    const invalidBody = (await invalidSlugRes.json()) as { error: { code: string } };
    assert.equal(invalidBody.error.code, 'VALIDATION_ERROR');
  });
});
