import { z } from 'zod';
import type { PublicPartner } from '../../types/partner.ts';
import type { CollectionMode } from '../../types/request.ts';

export function getTodayDateInputValue(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isTodayOrFutureDateString(value: string, now: Date = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return value >= getTodayDateInputValue(now);
}

export const itemDetailsStepSchema = z.object({
  itemName: z.string().trim().min(2, 'Item name must be at least 2 characters').max(150),
  quantity: z.coerce
    .number()
    .int('Quantity must be a whole number')
    .min(1, 'Quantity must be at least 1')
    .max(1000, 'Quantity cannot exceed 1000'),
  condition: z.enum(['WORKING', 'PARTIALLY_WORKING', 'NON_WORKING', 'DAMAGED']),
  description: z.string().trim().min(5, 'Description must be at least 5 characters').max(2000),
});

export const locationStepSchema = z
  .object({
    approxAddress: z
      .string()
      .trim()
      .min(3, 'Enter an approximate address or locality (at least 3 characters)')
      .max(255),
    latitude: z.number().min(-90).max(90).nullable(),
    longitude: z.number().min(-180).max(180).nullable(),
  })
  .refine(
    (data) =>
      (data.latitude === null && data.longitude === null) ||
      (data.latitude !== null && data.longitude !== null),
    {
      message: 'Latitude and longitude must both be set or both cleared.',
      path: ['latitude'],
    },
  );

export const partnerAndScheduleStepSchema = z
  .object({
    partnerId: z.string().uuid('Please select an eligible verified partner'),
    collectionMode: z.enum(['PICKUP', 'DROPOFF']),
    preferredDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a valid preferred date')
      .refine((d) => isTodayOrFutureDateString(d), 'Preferred date must be today or in the future'),
    pickupAddress: z.string().trim().max(255),
    userNotes: z.string().trim().max(1000),
  })
  .refine(
    (data) => data.collectionMode !== 'PICKUP' || data.pickupAddress.trim().length >= 3,
    {
      message: 'Pickup address (at least 3 characters) is required for Doorstep Pickup.',
      path: ['pickupAddress'],
    },
  );

export function filterEligiblePartnersForCategory(
  partners: PublicPartner[],
  categoryId: string,
): PublicPartner[] {
  if (!categoryId) return [];
  return partners.filter(
    (p) =>
      p.isVerified &&
      p.isEligibleForCollection &&
      p.categories.some((c) => c.id === categoryId) &&
      (p.supportsPickup || p.supportsDropoff),
  );
}

export function getSupportedCollectionModes(partner: PublicPartner | null): CollectionMode[] {
  if (!partner || !partner.isEligibleForCollection) return [];
  const modes: CollectionMode[] = [];
  if (partner.supportsPickup) modes.push('PICKUP');
  if (partner.supportsDropoff) modes.push('DROPOFF');
  return modes;
}
