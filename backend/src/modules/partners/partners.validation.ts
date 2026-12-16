import { z } from 'zod';

const booleanFlag = z.enum(['true', 'false']).transform((v) => v === 'true');

export const listPartnersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  search: z.string().trim().max(120).optional(),
  city: z.string().trim().max(100).optional(),
  categoryId: z.string().uuid('Invalid category ID format').optional(),
  pickup: booleanFlag.optional(),
  dropoff: booleanFlag.optional(),
  verifiedOnly: booleanFlag.optional().default('true'),
  includeDemo: booleanFlag.optional().default('true'),
});

export const partnerIdParamsSchema = z.object({
  id: z.string().uuid('Invalid partner ID format'),
});

export type ListPartnersQuery = z.infer<typeof listPartnersQuerySchema>;
export type PartnerIdParams = z.infer<typeof partnerIdParamsSchema>;
