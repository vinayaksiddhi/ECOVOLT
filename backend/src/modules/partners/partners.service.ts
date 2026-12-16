import { Prisma, VerificationStatus, type PrismaClient } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import type { ListPartnersQuery } from './partners.validation';

export interface PublicPartnerCategory {
  id: string;
  name: string;
  slug: string;
  isBatteryCategory: boolean;
}

export interface PublicPartnerDto {
  id: string;
  organizationName: string;
  registrationNumber: string | null;
  email: string | null;
  phone: string | null;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  latitude: number | null;
  longitude: number | null;
  serviceAreas: string[];
  supportsPickup: boolean;
  supportsDropoff: boolean;
  operatingHours: string | null;
  verificationStatus: 'VERIFIED' | 'PENDING';
  isVerified: boolean;
  isEligibleForCollection: boolean;
  isDemo: boolean;
  categories: PublicPartnerCategory[];
}

export interface PaginatedPartnersResult {
  partners: PublicPartnerDto[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

const partnerPublicSelect = {
  id: true,
  organizationName: true,
  registrationNumber: true,
  email: true,
  phone: true,
  address: true,
  city: true,
  state: true,
  postalCode: true,
  latitude: true,
  longitude: true,
  serviceAreas: true,
  supportsPickup: true,
  supportsDropoff: true,
  operatingHours: true,
  verificationStatus: true,
  isDemo: true,
  isActive: true,
  partnerCategories: {
    where: {
      category: { isActive: true },
    },
    select: {
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
          isBatteryCategory: true,
        },
      },
    },
    orderBy: {
      category: {
        sortOrder: 'asc' as const,
      },
    },
  },
} satisfies Prisma.PartnerSelect;

type SelectedPartner = Prisma.PartnerGetPayload<{ select: typeof partnerPublicSelect }>;

export function toPublicPartnerDto(partner: SelectedPartner): PublicPartnerDto {
  const isVerified = partner.verificationStatus === VerificationStatus.VERIFIED;

  return {
    id: partner.id,
    organizationName: partner.organizationName,
    registrationNumber: isVerified ? partner.registrationNumber : null,
    email: isVerified ? partner.email : null,
    phone: isVerified ? partner.phone : null,
    address: partner.address,
    city: partner.city,
    state: partner.state,
    postalCode: partner.postalCode,
    latitude: partner.latitude,
    longitude: partner.longitude,
    serviceAreas: partner.serviceAreas,
    supportsPickup: partner.supportsPickup,
    supportsDropoff: partner.supportsDropoff,
    operatingHours: partner.operatingHours,
    verificationStatus: isVerified ? 'VERIFIED' : 'PENDING',
    isVerified,
    isEligibleForCollection: isVerified && partner.isActive,
    isDemo: partner.isDemo,
    categories: partner.partnerCategories.map((pc) => pc.category),
  };
}

export async function listPublicPartners(
  query: ListPartnersQuery,
  db: PrismaClient = prisma,
): Promise<PaginatedPartnersResult> {
  const allowedStatuses = query.verifiedOnly
    ? [VerificationStatus.VERIFIED]
    : [VerificationStatus.VERIFIED, VerificationStatus.PENDING];

  const searchTerm = query.search?.trim();
  const cityTerm = query.city?.trim();

  const where: Prisma.PartnerWhereInput = {
    isActive: true,
    verificationStatus: { in: allowedStatuses },
    ...(query.includeDemo === false ? { isDemo: false } : {}),
    ...(query.pickup === true ? { supportsPickup: true } : {}),
    ...(query.dropoff === true ? { supportsDropoff: true } : {}),
    ...(query.categoryId
      ? {
          partnerCategories: {
            some: {
              categoryId: query.categoryId,
              category: { isActive: true },
            },
          },
        }
      : {}),
    ...(cityTerm
      ? {
          OR: [
            { city: { contains: cityTerm, mode: 'insensitive' } },
            { serviceAreas: { has: cityTerm } },
          ],
        }
      : {}),
    ...(searchTerm
      ? {
          OR: [
            { organizationName: { contains: searchTerm, mode: 'insensitive' } },
            { city: { contains: searchTerm, mode: 'insensitive' } },
            { address: { contains: searchTerm, mode: 'insensitive' } },
            { serviceAreas: { has: searchTerm } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [rows, total] = await Promise.all([
    db.partner.findMany({
      where,
      select: partnerPublicSelect,
      orderBy: [{ verificationStatus: 'asc' }, { isDemo: 'asc' }, { organizationName: 'asc' }],
      skip,
      take: query.limit,
    }),
    db.partner.count({ where }),
  ]);

  return {
    partners: rows.map(toPublicPartnerDto),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getPublicPartnerById(
  id: string,
  db: PrismaClient = prisma,
): Promise<PublicPartnerDto> {
  const row = await db.partner.findFirst({
    where: {
      id,
      isActive: true,
      verificationStatus: { in: [VerificationStatus.VERIFIED, VerificationStatus.PENDING] },
    },
    select: partnerPublicSelect,
  });

  if (!row) {
    throw new AppError(404, 'PARTNER_NOT_FOUND', 'Recycler partner not found.');
  }

  return toPublicPartnerDto(row);
}
