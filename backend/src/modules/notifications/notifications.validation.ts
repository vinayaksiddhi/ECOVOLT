import { z } from 'zod';

const booleanFlag = z.enum(['true', 'false']).transform((v) => v === 'true');

export const listNotificationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  unreadOnly: booleanFlag.optional().default('false'),
});

export const notificationIdParamsSchema = z.object({
  id: z.string().uuid('Invalid notification ID format'),
});

export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>;
