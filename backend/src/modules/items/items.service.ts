import { Prisma, type PrismaClient } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import {
  isSafeOwnedImagePath,
  removeStoredImagePath,
  signStoredImagePath,
  type StorageOps,
} from '../uploads/uploads.service';
import type { CreateItemInput, ListItemsQuery } from './items.validation';

const itemSelect = {
  id: true,
  userId: true,
  categoryId: true,
  itemName: true,
  quantity: true,
  description: true,
  condition: true,
  imagePath: true,
  approxAddress: true,
  latitude: true,
  longitude: true,
  createdAt: true,
  updatedAt: true,
  category: {
    select: {
      id: true,
      name: true,
      slug: true,
      isBatteryCategory: true,
    },
  },
  _count: {
    select: {
      requests: true,
    },
  },
} satisfies Prisma.EwasteItemSelect;

type SelectedItem = Prisma.EwasteItemGetPayload<{ select: typeof itemSelect }>;

export interface ItemDto {
  id: string;
  userId: string;
  categoryId: string;
  itemName: string;
  quantity: number;
  description: string;
  condition: SelectedItem['condition'];
  imagePath: string | null;
  imageUrl: string | null;
  approxAddress: string;
  latitude: number | null;
  longitude: number | null;
  createdAt: Date;
  updatedAt: Date;
  category: SelectedItem['category'];
  requestCount: number;
}

async function hydrateItem(item: SelectedItem, storageOps: StorageOps = {}): Promise<ItemDto> {
  const signedUrl = await signStoredImagePath(item.imagePath, storageOps);
  return {
    id: item.id,
    userId: item.userId,
    categoryId: item.categoryId,
    itemName: item.itemName,
    quantity: item.quantity,
    description: item.description,
    condition: item.condition,
    imagePath: item.imagePath,
    imageUrl: signedUrl,
    approxAddress: item.approxAddress,
    latitude: item.latitude,
    longitude: item.longitude,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    category: item.category,
    requestCount: item._count.requests,
  };
}

export async function listCitizenItems(
  userId: string,
  query: ListItemsQuery,
  db: PrismaClient = prisma,
  storageOps: StorageOps = {},
) {
  const where: Prisma.EwasteItemWhereInput = {
    userId,
    ...(query.categoryId ? { categoryId: query.categoryId } : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [rows, total] = await Promise.all([
    db.ewasteItem.findMany({
      where,
      select: itemSelect,
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.limit,
    }),
    db.ewasteItem.count({ where }),
  ]);

  const items = await Promise.all(rows.map((row) => hydrateItem(row, storageOps)));

  return {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function createCitizenItem(
  userId: string,
  input: CreateItemInput,
  db: PrismaClient = prisma,
  storageOps: StorageOps = {},
): Promise<ItemDto> {
  const category = await db.ewasteCategory.findFirst({
    where: { id: input.categoryId, isActive: true },
    select: { id: true },
  });

  if (!category) {
    throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Selected e-waste category was not found.');
  }

  const normalizedImagePath = input.imagePath?.trim() || null;
  if (normalizedImagePath && !isSafeOwnedImagePath(normalizedImagePath, userId)) {
    throw new AppError(
      403,
      'INVALID_IMAGE_PATH',
      'Image reference is invalid or does not belong to your account.',
    );
  }

  const created = await db.ewasteItem.create({
    data: {
      userId,
      categoryId: input.categoryId,
      itemName: input.itemName,
      quantity: input.quantity,
      description: input.description,
      condition: input.condition,
      imagePath: normalizedImagePath,
      imageUrl: null,
      approxAddress: input.approxAddress,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
    },
    select: itemSelect,
  });

  return hydrateItem(created, storageOps);
}

export async function getCitizenItemById(
  userId: string,
  itemId: string,
  db: PrismaClient = prisma,
  storageOps: StorageOps = {},
): Promise<ItemDto> {
  const item = await db.ewasteItem.findUnique({
    where: { id: itemId },
    select: itemSelect,
  });

  if (!item) {
    throw new AppError(404, 'ITEM_NOT_FOUND', 'E-waste item not found.');
  }

  if (item.userId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have permission to access this item.');
  }

  return hydrateItem(item, storageOps);
}

export async function deleteCitizenItem(
  userId: string,
  itemId: string,
  db: PrismaClient = prisma,
  storageOps: StorageOps = {},
): Promise<void> {
  const item = await db.ewasteItem.findUnique({
    where: { id: itemId },
    select: {
      id: true,
      userId: true,
      imagePath: true,
      _count: { select: { requests: true } },
    },
  });

  if (!item) {
    throw new AppError(404, 'ITEM_NOT_FOUND', 'E-waste item not found.');
  }

  if (item.userId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have permission to delete this item.');
  }

  if (item._count.requests > 0) {
    throw new AppError(
      409,
      'ITEM_IN_USE',
      'Cannot delete an item that is linked to disposal requests.',
    );
  }

  await db.ewasteItem.delete({ where: { id: itemId } });
  await removeStoredImagePath(item.imagePath, storageOps);
}
