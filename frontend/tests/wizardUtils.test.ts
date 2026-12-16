import assert from 'node:assert/strict';
import test from 'node:test';
import {
  filterEligiblePartnersForCategory,
  getSupportedCollectionModes,
  isTodayOrFutureDateString,
  itemDetailsStepSchema,
  locationStepSchema,
  partnerAndScheduleStepSchema,
} from '../src/components/citizen/wizardUtils.ts';
import type { PublicPartner } from '../src/types/partner.ts';

const catLaptop = '44444444-4444-4444-8444-444444444401';
const catBattery = '44444444-4444-4444-8444-444444444409';

function makePartner(overrides: Partial<PublicPartner> = {}): PublicPartner {
  return {
    id: '22222222-2222-4222-8222-222222222101',
    organizationName: 'Verified Hub',
    registrationNumber: 'DEMO-01',
    email: 'hub@example.com',
    phone: '+918000000101',
    address: 'Yelahanka',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560064',
    latitude: 13.1,
    longitude: 77.6,
    serviceAreas: ['Yelahanka'],
    supportsPickup: true,
    supportsDropoff: true,
    operatingHours: '9-6',
    verificationStatus: 'VERIFIED',
    isVerified: true,
    isEligibleForCollection: true,
    isDemo: true,
    categories: [{ id: catLaptop, name: 'Laptops', slug: 'laptops', isBatteryCategory: false }],
    ...overrides,
  };
}

test('filterEligiblePartnersForCategory excludes pending, ineligible, and non-matching partners', () => {
  const partners = [
    makePartner({ id: 'p-verified-ok' }),
    makePartner({
      id: 'p-pending',
      verificationStatus: 'PENDING',
      isVerified: false,
      isEligibleForCollection: false,
    }),
    makePartner({
      id: 'p-wrong-cat',
      categories: [
        {
          id: catBattery,
          name: 'Batteries & Power Banks',
          slug: 'batteries-power-banks',
          isBatteryCategory: true,
        },
      ],
    }),
    makePartner({ id: 'p-no-modes', supportsPickup: false, supportsDropoff: false }),
  ];

  const eligible = filterEligiblePartnersForCategory(partners, catLaptop);
  assert.deepEqual(
    eligible.map((p) => p.id),
    ['p-verified-ok'],
  );
});

test('getSupportedCollectionModes reflects partner pickup/dropoff flags', () => {
  assert.deepEqual(
    getSupportedCollectionModes(makePartner({ supportsPickup: false, supportsDropoff: true })),
    ['DROPOFF'],
  );
  assert.deepEqual(
    getSupportedCollectionModes(makePartner({ supportsPickup: true, supportsDropoff: false })),
    ['PICKUP'],
  );
  assert.deepEqual(
    getSupportedCollectionModes(makePartner({ isEligibleForCollection: false })),
    [],
  );
});

test('wizard step schemas enforce item details, paired location, and schedule validation', () => {
  assert.equal(
    itemDetailsStepSchema.safeParse({
      itemName: 'Dell XPS',
      quantity: 1,
      condition: 'NON_WORKING',
      description: 'Dead motherboard',
    }).success,
    true,
  );
  assert.equal(
    itemDetailsStepSchema.safeParse({
      itemName: 'A',
      quantity: 0,
      condition: 'NON_WORKING',
      description: 'no',
    }).success,
    false,
  );

  assert.equal(
    locationStepSchema.safeParse({
      approxAddress: 'Yelahanka, Bengaluru',
      latitude: null,
      longitude: null,
    }).success,
    true,
  );
  assert.equal(
    locationStepSchema.safeParse({
      approxAddress: 'Yelahanka',
      latitude: 13.1,
      longitude: null,
    }).success,
    false,
  );

  assert.equal(isTodayOrFutureDateString('2020-01-01', new Date('2026-12-17T00:00:00Z')), false);
  assert.equal(isTodayOrFutureDateString('2099-12-31', new Date('2026-12-17T00:00:00Z')), true);

  const pickupMissingAddress = partnerAndScheduleStepSchema.safeParse({
    partnerId: '22222222-2222-4222-8222-222222222101',
    collectionMode: 'PICKUP',
    preferredDate: '2099-12-31',
    pickupAddress: '',
    userNotes: '',
  });
  assert.equal(pickupMissingAddress.success, false);

  const dropoffNoPickupAddress = partnerAndScheduleStepSchema.safeParse({
    partnerId: '22222222-2222-4222-8222-222222222101',
    collectionMode: 'DROPOFF',
    preferredDate: '2099-12-31',
    pickupAddress: '',
    userNotes: 'Bringing at 11 AM',
  });
  assert.equal(dropoffNoPickupAddress.success, true);
});
