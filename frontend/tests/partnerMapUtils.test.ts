import assert from 'node:assert/strict';
import test from 'node:test';
import { getMappablePartners } from '../src/components/recyclers/partnerMapUtils.ts';
import type { PublicPartner } from '../src/types/partner.ts';

function makePartner(id: string, lat: number | null, lng: number | null): PublicPartner {
  return {
    id,
    organizationName: `Partner ${id}`,
    registrationNumber: null,
    email: null,
    phone: null,
    address: '123 Main Rd',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560064',
    latitude: lat,
    longitude: lng,
    serviceAreas: ['Yelahanka'],
    supportsPickup: true,
    supportsDropoff: true,
    operatingHours: null,
    verificationStatus: 'VERIFIED',
    isVerified: true,
    isEligibleForCollection: true,
    isDemo: true,
    categories: [],
  };
}

test('getMappablePartners separates valid coordinates from missing coordinates gracefully', () => {
  const input = [
    makePartner('p1', 13.1007, 77.5963),
    makePartner('p2', null, 77.6),
    makePartner('p3', 12.97, null),
    makePartner('p4', 12.9756, 77.6066),
  ];

  const { mappable, missingCoordinatesCount } = getMappablePartners(input);
  assert.equal(mappable.length, 2);
  assert.deepEqual(
    mappable.map((p) => p.id),
    ['p1', 'p4'],
  );
  assert.equal(missingCoordinatesCount, 2);
});
