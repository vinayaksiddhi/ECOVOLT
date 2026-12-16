import { z } from 'zod';

export const syncProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  phone: z.string().trim().min(7).max(20).optional().or(z.literal('')),
  addressLine: z.string().trim().max(255).optional().or(z.literal('')),
  city: z.string().trim().max(100).optional().or(z.literal('')),
  state: z.string().trim().max(100).optional().or(z.literal('')),
  postalCode: z.string().trim().max(20).optional().or(z.literal('')),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
});

export const updateProfileSchema = syncProfileSchema.partial();

export type SyncProfileInput = z.infer<typeof syncProfileSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
