import { VerificationStatus, type PrismaClient } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import type { ListCategoriesQuery } from './categories.validation';

export interface CategoryWithPartnerCount {
  id: string;
  name: string;
  slug: string;
  description: string;
  isBatteryCategory: boolean;
  handlingInstructions: string;
  preparationSteps: string;
  disposalRoute: string;
  specialPrecautions: string;
  isActive: boolean;
  sortOrder: number;
  verifiedPartnerCount: number;
}

export async function listCategories(
  query: ListCategoriesQuery,
  db: PrismaClient = prisma,
): Promise<CategoryWithPartnerCount[]> {
  const searchTerm = query.search?.trim();

  const rows = await db.ewasteCategory.findMany({
    where: {
      ...(query.activeOnly ? { isActive: true } : {}),
      ...(query.batteryOnly !== undefined ? { isBatteryCategory: query.batteryOnly } : {}),
      ...(searchTerm
        ? {
            OR: [
              { name: { contains: searchTerm, mode: 'insensitive' } },
              { description: { contains: searchTerm, mode: 'insensitive' } },
              { handlingInstructions: { contains: searchTerm, mode: 'insensitive' } },
              { preparationSteps: { contains: searchTerm, mode: 'insensitive' } },
              { disposalRoute: { contains: searchTerm, mode: 'insensitive' } },
              { specialPrecautions: { contains: searchTerm, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: {
      partnerCategories: {
        where: {
          partner: {
            isActive: true,
            verificationStatus: VerificationStatus.VERIFIED,
          },
        },
        select: { id: true },
      },
    },
  });

  return rows.map(({ partnerCategories, ...category }) => ({
    id: category.id,
    name: category.name,
    slug: category.slug,
    description: category.description,
    isBatteryCategory: category.isBatteryCategory,
    handlingInstructions: category.handlingInstructions,
    preparationSteps: category.preparationSteps,
    disposalRoute: category.disposalRoute,
    specialPrecautions: category.specialPrecautions,
    isActive: category.isActive,
    sortOrder: category.sortOrder,
    verifiedPartnerCount: partnerCategories.length,
  }));
}

export async function getCategoryBySlug(
  slug: string,
  db: PrismaClient = prisma,
): Promise<CategoryWithPartnerCount> {
  const row = await db.ewasteCategory.findUnique({
    where: { slug },
    include: {
      partnerCategories: {
        where: {
          partner: {
            isActive: true,
            verificationStatus: VerificationStatus.VERIFIED,
          },
        },
        select: { id: true },
      },
    },
  });

  if (!row) {
    throw new AppError(404, 'CATEGORY_NOT_FOUND', `Category '${slug}' was not found.`);
  }

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    isBatteryCategory: row.isBatteryCategory,
    handlingInstructions: row.handlingInstructions,
    preparationSteps: row.preparationSteps,
    disposalRoute: row.disposalRoute,
    specialPrecautions: row.specialPrecautions,
    isActive: row.isActive,
    sortOrder: row.sortOrder,
    verifiedPartnerCount: row.partnerCategories.length,
  };
}
