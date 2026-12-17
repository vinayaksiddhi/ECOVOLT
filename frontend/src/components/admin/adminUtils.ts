import { z } from 'zod';
import type { BadgeTone } from '../ui/Badge.tsx';
import type { UserRole } from '../../types/auth.ts';
import type { PartnerVerificationStatus } from '../../types/partner.ts';

export const USER_ROLE_META: Record<UserRole, { label: string; tone: BadgeTone }> = {
  CITIZEN: { label: 'Citizen', tone: 'forest' },
  RECYCLER: { label: 'Recycler', tone: 'info' },
  ADMIN: { label: 'Admin', tone: 'warning' },
};

export function slugifyCategoryName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

export function sanitizeCsvCell(value: unknown): string {
  const raw = value == null ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildCsvDocument(headers: string[], rows: unknown[][]): string {
  const headerLine = headers.map(sanitizeCsvCell).join(',');
  const bodyLines = rows.map((row) => row.map(sanitizeCsvCell).join(','));
  return [headerLine, ...bodyLines].join('\r\n');
}

export const provisionRecyclerFormSchema = z
  .object({
    email: z.string().trim().email('Valid operator email is required').max(255),
    temporaryPassword: z
      .string()
      .min(8, 'Temporary password must be at least 8 characters')
      .max(128),
    fullName: z.string().trim().min(2, 'Operator full name is required').max(120),
    organizationName: z.string().trim().min(2, 'Organisation name is required').max(180),
    registrationNumber: z.string().trim().max(100),
    phone: z.string().trim().min(7, 'Phone must be at least 7 characters').max(20),
    address: z.string().trim().min(5, 'Facility street address is required').max(255),
    city: z.string().trim().min(2, 'City is required').max(100),
    state: z.string().trim().min(2, 'State is required').max(100),
    postalCode: z.string().trim().min(4, 'Postal code is required').max(20),
    operatingHours: z.string().trim().max(150),
    serviceAreasText: z.string().trim().max(500),
    supportsPickup: z.boolean(),
    supportsDropoff: z.boolean(),
    initialVerificationStatus: z.enum(['VERIFIED', 'PENDING']),
    verificationRemarks: z.string().trim().max(500),
  })
  .refine((data) => data.supportsPickup || data.supportsDropoff, {
    message: 'Enable at least Pickup or Drop-off service.',
    path: ['supportsPickup'],
  });

export type ProvisionRecyclerFormValues = z.infer<typeof provisionRecyclerFormSchema>;

export const verifyPartnerFormSchema = z
  .object({
    verificationStatus: z.enum(['PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED']),
    verificationRemarks: z.string().trim().max(1000),
  })
  .refine(
    (data) =>
      (data.verificationStatus !== 'REJECTED' && data.verificationStatus !== 'SUSPENDED') ||
      data.verificationRemarks.trim().length >= 5,
    {
      message: 'Provide remarks (at least 5 characters) when rejecting or suspending a partner.',
      path: ['verificationRemarks'],
    },
  );

export type VerifyPartnerFormValues = z.infer<typeof verifyPartnerFormSchema>;

export const adminCategoryFormSchema = z.object({
  name: z.string().trim().min(2, 'Category name is required').max(100),
  slug: z
    .string()
    .trim()
    .min(2, 'Slug is required')
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase kebab-case (e.g. smart-tvs)'),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(2000),
  isBatteryCategory: z.boolean(),
  handlingInstructions: z
    .string()
    .trim()
    .min(10, 'Handling instructions must be at least 10 characters')
    .max(2000),
  preparationSteps: z
    .string()
    .trim()
    .min(10, 'Preparation steps must be at least 10 characters')
    .max(2000),
  disposalRoute: z
    .string()
    .trim()
    .min(10, 'Disposal route must be at least 10 characters')
    .max(2000),
  specialPrecautions: z
    .string()
    .trim()
    .min(5, 'Special precautions must be at least 5 characters')
    .max(2000),
  isActive: z.boolean(),
  sortOrder: z.coerce.number().int().min(0).max(1000),
});

export type AdminCategoryFormValues = z.infer<typeof adminCategoryFormSchema>;

export function canTransitionPartnerVerification(
  current: PartnerVerificationStatus,
  next: PartnerVerificationStatus,
): boolean {
  return current !== next || next === 'VERIFIED' || next === 'PENDING';
}
