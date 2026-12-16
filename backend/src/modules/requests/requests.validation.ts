import { CollectionMode, RequestStatus } from '@prisma/client';
import { z } from 'zod';

function isTodayOrFutureUtcDate(dateStr: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return false;
  const parsed = new Date(`${dateStr}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  if (parsed.toISOString().slice(0, 10) !== dateStr) return false;

  const now = new Date();
  const todayUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  return parsed.getTime() >= todayUtc.getTime();
}

export const createRequestSchema = z
  .object({
    itemId: z.string().uuid('Valid e-waste item ID is required'),
    partnerId: z.string().uuid('Valid verified partner ID is required'),
    collectionMode: z.nativeEnum(CollectionMode),
    preferredDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Preferred date must use YYYY-MM-DD format')
      .refine(isTodayOrFutureUtcDate, 'Preferred date must be today or in the future'),
    pickupAddress: z.string().trim().max(255).optional().nullable(),
    latitude: z.number().min(-90).max(90).optional().nullable(),
    longitude: z.number().min(-180).max(180).optional().nullable(),
    userNotes: z.string().trim().max(1000).optional().nullable(),
  })
  .refine(
    (data) =>
      data.collectionMode !== CollectionMode.PICKUP ||
      (typeof data.pickupAddress === 'string' && data.pickupAddress.trim().length >= 3),
    {
      message: 'Pickup address (at least 3 characters) is required for PICKUP requests.',
      path: ['pickupAddress'],
    },
  )
  .refine(
    (data) =>
      (data.latitude == null && data.longitude == null) ||
      (typeof data.latitude === 'number' && typeof data.longitude === 'number'),
    {
      message: 'Both latitude and longitude must be provided together.',
      path: ['latitude'],
    },
  );

export const listMyRequestsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  status: z.nativeEnum(RequestStatus).optional(),
});

export const requestIdParamsSchema = z.object({
  id: z.string().uuid('Invalid request ID format'),
});

export const cancelRequestSchema = z.object({
  reason: z.string().trim().max(500).optional().nullable(),
});

export type CreateRequestInput = z.infer<typeof createRequestSchema>;
export type ListMyRequestsQuery = z.infer<typeof listMyRequestsQuerySchema>;
export type CancelRequestInput = z.infer<typeof cancelRequestSchema>;
