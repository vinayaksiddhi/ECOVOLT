import type { PublicPartner } from '../../types/partner';

export interface MappablePartner extends PublicPartner {
  latitude: number;
  longitude: number;
}

export const DEFAULT_MAP_CENTER: [number, number] = [13.02, 77.57];

export function getMappablePartners(partners: PublicPartner[]): {
  mappable: MappablePartner[];
  missingCoordinatesCount: number;
} {
  const mappable = partners.filter(
    (p): p is MappablePartner =>
      typeof p.latitude === 'number' &&
      Number.isFinite(p.latitude) &&
      typeof p.longitude === 'number' &&
      Number.isFinite(p.longitude),
  );

  return {
    mappable,
    missingCoordinatesCount: partners.length - mappable.length,
  };
}
