import {
  CollectionMode,
  DisposalOutcome,
  RequestStatus,
  ScheduleStatus,
} from '@prisma/client';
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

export const recyclerRequestIdParamsSchema = z.object({
  id: z.string().uuid('Invalid disposal request ID format'),
});

export const updateRecyclerProfileSchema = z
  .object({
    organizationName: z
      .string()
      .trim()
      .min(2, 'Organization name must be at least 2 characters')
      .max(180),
    registrationNumber: z.string().trim().max(100).optional().nullable(),
    email: z.string().trim().email('Valid contact email is required').max(255),
    phone: z
      .string()
      .trim()
      .min(7, 'Contact phone must be at least 7 characters')
      .max(20, 'Contact phone must be 20 characters or less'),
    address: z.string().trim().min(5, 'Facility address must be at least 5 characters').max(255),
    city: z.string().trim().min(2, 'City is required').max(100),
    state: z.string().trim().min(2, 'State is required').max(100),
    postalCode: z.string().trim().min(4, 'Postal code is required').max(20),
    latitude: z.number().min(-90).max(90).optional().nullable(),
    longitude: z.number().min(-180).max(180).optional().nullable(),
    serviceAreas: z
      .array(z.string().trim().min(1).max(100))
      .max(30, 'Too many service areas')
      .optional(),
    supportsPickup: z.boolean(),
    supportsDropoff: z.boolean(),
    operatingHours: z.string().trim().max(150).optional().nullable(),
    categoryIds: z
      .array(z.string().uuid('Each category ID must be a valid UUID'))
      .min(1, 'Select at least one accepted e-waste category')
      .optional(),
  })
  .refine((data) => data.supportsPickup || data.supportsDropoff, {
    message: 'Partner must support at least Pickup or Drop-off collection.',
    path: ['supportsPickup'],
  })
  .refine(
    (data) =>
      (data.latitude == null && data.longitude == null) ||
      (typeof data.latitude === 'number' && typeof data.longitude === 'number'),
    {
      message: 'Both latitude and longitude must be provided together.',
      path: ['latitude'],
    },
  );

export const listRecyclerRequestsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  status: z.nativeEnum(RequestStatus).optional(),
  collectionMode: z.nativeEnum(CollectionMode).optional(),
  search: z.string().trim().max(100).optional(),
});

export const listRecyclerSchedulesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  status: z.nativeEnum(ScheduleStatus).optional(),
  from: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'From date must use YYYY-MM-DD format')
    .optional(),
  to: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'To date must use YYYY-MM-DD format')
    .optional(),
});

export const recyclerDisposalDetailsSchema = z.object({
  actualQuantity: z.coerce.number().int().min(1).max(10000).optional(),
  weightKg: z.coerce.number().min(0).max(999999.99).optional().nullable(),
  processingMethod: z.string().trim().max(150).optional().nullable(),
  processingNotes: z.string().trim().max(2000).optional().nullable(),
  outcomeStatus: z.nativeEnum(DisposalOutcome).optional(),
  referenceCode: z.string().trim().max(80).optional().nullable(),
});

export const updateRecyclerStatusSchema = z.object({
  status: z.enum([
    RequestStatus.UNDER_REVIEW,
    RequestStatus.ACCEPTED,
    RequestStatus.REJECTED,
    RequestStatus.COLLECTED,
    RequestStatus.RECEIVED,
    RequestStatus.PROCESSING,
    RequestStatus.COMPLETED,
  ]),
  remarks: z.string().trim().max(1000).optional().nullable(),
  rejectionReason: z.string().trim().max(1000).optional().nullable(),
  disposalDetails: recyclerDisposalDetailsSchema.optional(),
});

export const updateDisposalRecordSchema = recyclerDisposalDetailsSchema.extend({
  actualQuantity: z.coerce.number().int().min(1).max(10000),
});

export const schedulePickupSchema = z.object({
  scheduledDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Scheduled date must use YYYY-MM-DD format')
    .refine(isTodayOrFutureUtcDate, 'Scheduled date must be today or in the future'),
  timeSlot: z.string().trim().min(3, 'Time slot is required').max(60),
  collectorName: z.string().trim().min(2, 'Collector name is required').max(120),
  collectorPhone: z
    .string()
    .trim()
    .min(7, 'Collector phone must be at least 7 characters')
    .max(20, 'Collector phone must be 20 characters or less'),
  vehicleInfo: z.string().trim().max(100).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export type UpdateRecyclerProfileInput = z.infer<typeof updateRecyclerProfileSchema>;
export type ListRecyclerRequestsQuery = z.infer<typeof listRecyclerRequestsQuerySchema>;
export type ListRecyclerSchedulesQuery = z.infer<typeof listRecyclerSchedulesQuerySchema>;
export type RecyclerDisposalDetailsInput = z.infer<typeof recyclerDisposalDetailsSchema>;
export type UpdateRecyclerStatusInput = z.infer<typeof updateRecyclerStatusSchema>;
export type UpdateDisposalRecordInput = z.infer<typeof updateDisposalRecordSchema>;
export type SchedulePickupInput = z.infer<typeof schedulePickupSchema>;
