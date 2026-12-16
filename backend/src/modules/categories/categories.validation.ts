import { z } from 'zod';

const booleanQueryFlag = z
  .enum(['true', 'false'])
  .transform((val) => val === 'true');

export const listCategoriesQuerySchema = z.object({
  activeOnly: booleanQueryFlag.optional().default('true'),
  batteryOnly: booleanQueryFlag.optional(),
  search: z.string().trim().max(100, 'Search query is too long').optional(),
});

export const categorySlugParamsSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9-]+$/, 'Invalid category slug format'),
});

export type ListCategoriesQuery = z.infer<typeof listCategoriesQuerySchema>;
export type CategorySlugParams = z.infer<typeof categorySlugParamsSchema>;
