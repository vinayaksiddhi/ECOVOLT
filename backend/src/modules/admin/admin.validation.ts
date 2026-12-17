import {
  CollectionMode,
  DisposalOutcome,
  RequestStatus,
  UserRole,
  VerificationStatus,
} from '@prisma/client';
import { z } from 'zod';

export const uuidParamSchema = z.object({
  id: z.string().uuid('Invalid resource ID format'),
});

export const listAdminUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  role: z.nativeEnum(UserRole).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  search: z.string().trim().max(100).optional(),
});

export const updateAdminUserStatusSchema = z.object({
  isActive: z.boolean(),
});

export const listAdminPartnersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  verificationStatus: z.nativeEnum(VerificationStatus).optional(),
  isDemo: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  search: z.string().trim().max(120).optional(),
});

export const provisionRecyclerSchema = z
  .object({
    email: z.string().trim().email('Valid email address is required').max(255),
    temporaryPassword: z
      .string()
      .min(8, 'Temporary password must be at least 8 characters')
      .max(128),
    fullName: z
      .string()
      .trim()
      .min(2, 'Operator full name must be at least 2 characters')
      .max(120),
    organizationName: z
      .string()
      .trim()
      .min(2, 'Organisation name must be at least 2 characters')
      .max(180),
    registrationNumber: z.string().trim().max(100).optional().nullable(),
    phone: z.string().trim().min(7, 'Phone must be at least 7 characters').max(20),
    address: z.string().trim().min(5, 'Facility address is required').max(255),
    city: z.string().trim().min(2, 'City is required').max(100),
    state: z.string().trim().min(2, 'State is required').max(100),
    postalCode: z.string().trim().min(4, 'Postal code is required').max(20),
    latitude: z.number().min(-90).max(90).optional().nullable(),
    longitude: z.number().min(-180).max(180).optional().nullable(),
    serviceAreas: z.array(z.string().trim().min(1).max(100)).max(30).default([]),
    supportsPickup: z.boolean().default(true),
    supportsDropoff: z.boolean().default(true),
    operatingHours: z.string().trim().max(150).optional().nullable(),
    categoryIds: z
      .array(z.string().uuid('Each category ID must be a valid UUID'))
      .min(1, 'Select at least one accepted e-waste category'),
    initialVerificationStatus: z
      .enum([VerificationStatus.PENDING, VerificationStatus.VERIFIED])
      .default(VerificationStatus.VERIFIED),
    verificationRemarks: z.string().trim().max(500).optional().nullable(),
  })
  .refine((data) => data.supportsPickup || data.supportsDropoff, {
    message: 'Partner must support at least Pickup or Drop-off service.',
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

export const verifyPartnerSchema = z
  .object({
    verificationStatus: z.nativeEnum(VerificationStatus),
    verificationRemarks: z.string().trim().max(1000).optional().nullable(),
  })
  .refine(
    (data) =>
      (data.verificationStatus !== VerificationStatus.REJECTED &&
        data.verificationStatus !== VerificationStatus.SUSPENDED) ||
      Boolean(data.verificationRemarks && data.verificationRemarks.trim().length >= 5),
    {
      message:
        'Provide verification remarks (at least 5 characters) when rejecting or suspending a partner.',
      path: ['verificationRemarks'],
    },
  );

export const listAdminCategoriesQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const createCategorySchema = z.object({
  name: z.string().trim().min(2, 'Category name is required').max(100),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase kebab-case (e.g. smart-tvs)'),
  description: z.string().trim().min(10, 'Description is required').max(2000),
  isBatteryCategory: z.boolean().default(false),
  handlingInstructions: z.string().trim().min(10, 'Handling instructions are required').max(2000),
  preparationSteps: z.string().trim().min(10, 'Preparation steps are required').max(2000),
  disposalRoute: z.string().trim().min(10, 'Disposal route is required').max(2000),
  specialPrecautions: z.string().trim().min(5, 'Special precautions are required').max(2000),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(1000).default(0),
});

export const updateCategorySchema = createCategorySchema.partial();

export const listAdminRequestsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.nativeEnum(RequestStatus).optional(),
  partnerId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional(),
  collectionMode: z.nativeEnum(CollectionMode).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  search: z.string().trim().max(100).optional(),
});

export const listAdminDisposalRecordsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  outcomeStatus: z.nativeEnum(DisposalOutcome).optional(),
  partnerId: z.string().uuid().optional(),
  isVerifiedData: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export type ListAdminUsersQuery = z.infer<typeof listAdminUsersQuerySchema>;
export type UpdateAdminUserStatusInput = z.infer<typeof updateAdminUserStatusSchema>;
export type ListAdminPartnersQuery = z.infer<typeof listAdminPartnersQuerySchema>;
export type ProvisionRecyclerInput = z.infer<typeof provisionRecyclerSchema>;
export type VerifyPartnerInput = z.infer<typeof verifyPartnerSchema>;
export type ListAdminCategoriesQuery = z.infer<typeof listAdminCategoriesQuerySchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type ListAdminRequestsQuery = z.infer<typeof listAdminRequestsQuerySchema>;
export type ListAdminDisposalRecordsQuery = z.infer<typeof listAdminDisposalRecordsQuerySchema>;
