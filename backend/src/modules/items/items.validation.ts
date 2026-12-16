import { ItemCondition } from '@prisma/client';
import { z } from 'zod';

export const listItemsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  categoryId: z.string().uuid('Invalid category ID format').optional(),
});

export const itemIdParamsSchema = z.object({
  id: z.string().uuid('Invalid item ID format'),
});

export const createItemSchema = z
  .object({
    categoryId: z.string().uuid('Valid e-waste category is required'),
    itemName: z.string().trim().min(2, 'Item name must be at least 2 characters').max(150),
    quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(1000),
    description: z.string().trim().min(5, 'Description must be at least 5 characters').max(2000),
    condition: z.nativeEnum(ItemCondition),
    imagePath: z.string().trim().max(500).optional().nullable(),
    approxAddress: z
      .string()
      .trim()
      .min(3, 'Approximate address must be at least 3 characters')
      .max(255),
    latitude: z.number().min(-90).max(90).optional().nullable(),
    longitude: z.number().min(-180).max(180).optional().nullable(),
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

export type ListItemsQuery = z.infer<typeof listItemsQuerySchema>;
export type CreateItemInput = z.infer<typeof createItemSchema>;
