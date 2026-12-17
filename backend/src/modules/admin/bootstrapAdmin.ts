import { UserRole, type PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { getSupabaseAdmin } from '../../config/supabase';
import { AppError } from '../../middleware/errorHandler';

export const provisionAdminSchema = z.object({
  email: z
    .string()
    .trim()
    .email('Valid administrator email address is required')
    .max(255)
    .transform((value) => value.toLowerCase()),
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(120)
    .default('Platform Administrator'),
  phone: z.string().trim().max(20).optional().nullable(),
  city: z.string().trim().max(100).optional().nullable(),
  state: z.string().trim().max(100).optional().nullable(),
});

export type ProvisionAdminInput = z.infer<typeof provisionAdminSchema>;
export type ProvisionAdminRawInput = z.input<typeof provisionAdminSchema>;

export interface VerifiedSupabaseAuthAccount {
  id: string;
  email: string;
  emailConfirmed: boolean;
}

export interface AdminBootstrapDeps {
  findAuthUserByEmail?: (email: string) => Promise<VerifiedSupabaseAuthAccount | null>;
}

function normalizeOptional(value?: string | null): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Looks up a Supabase Auth account by email using the server-only admin client.
 * Never bypasses email confirmation or exposes sensitive auth credentials.
 */
export async function findSupabaseAuthUserByEmail(
  email: string,
): Promise<VerifiedSupabaseAuthAccount | null> {
  const client = getSupabaseAdmin();
  const normalizedTarget = email.trim().toLowerCase();
  const perPage = 100;

  for (let page = 1; page <= 50; page++) {
    const { data, error } = await client.auth.admin.listUsers({ page, perPage });
    if (error) {
      throw new AppError(
        502,
        'AUTH_LOOKUP_FAILED',
        error.message || 'Unable to query Supabase Auth users.',
      );
    }

    const users = data?.users ?? [];
    const matched = users.find((u) => u.email?.trim().toLowerCase() === normalizedTarget);
    if (matched && matched.email) {
      return {
        id: matched.id,
        email: matched.email.trim().toLowerCase(),
        emailConfirmed: Boolean(matched.email_confirmed_at),
      };
    }

    if (users.length < perPage) {
      break;
    }
  }

  return null;
}

async function syncConfirmedAdminRecord(
  rawInput: ProvisionAdminRawInput,
  options: { requireNoExistingAdmin: boolean },
  db: PrismaClient = prisma,
  deps: AdminBootstrapDeps = {},
) {
  const parsed = provisionAdminSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid administrator provisioning details.',
    );
  }

  const input = parsed.data;
  const findAuthUser = deps.findAuthUserByEmail ?? findSupabaseAuthUserByEmail;

  if (options.requireNoExistingAdmin) {
    const existingAdminCount = await db.user.count({
      where: { role: UserRole.ADMIN },
    });
    if (existingAdminCount > 0) {
      throw new AppError(
        409,
        'INITIAL_ADMIN_ALREADY_EXISTS',
        'An administrator account already exists. Subsequent administrators must be provisioned by an authenticated administrator.',
      );
    }
  }

  const authUser = await findAuthUser(input.email);
  if (!authUser) {
    throw new AppError(
      404,
      'AUTH_USER_NOT_FOUND',
      'No Supabase Auth account matches that email. Register or create the user in Supabase Authentication, confirm its email verification link, and retry.',
    );
  }

  if (!authUser.emailConfirmed) {
    throw new AppError(
      403,
      'EMAIL_NOT_CONFIRMED',
      'Email confirmation is still pending for this Supabase Auth account. Verify the confirmation email before assigning the ADMIN role.',
    );
  }

  const existingById = await db.user.findUnique({
    where: { id: authUser.id },
    include: { partner: { select: { id: true } } },
  });

  if (existingById?.isDemo) {
    throw new AppError(
      403,
      'DEMO_USER_FORBIDDEN',
      'Seeded demo accounts cannot be elevated to administrator.',
    );
  }

  if (existingById && (existingById.role === UserRole.RECYCLER || existingById.partner)) {
    throw new AppError(
      409,
      'PARTNER_USER_CONFLICT',
      'An account linked to a Recycler partner organisation cannot be promoted directly to ADMIN.',
    );
  }

  const existingByEmail = await db.user.findUnique({
    where: { email: authUser.email },
    select: { id: true },
  });

  if (existingByEmail && existingByEmail.id !== authUser.id) {
    throw new AppError(
      409,
      'IDENTITY_MISMATCH',
      'PostgreSQL contains a conflicting user record ID for this email address.',
    );
  }

  const synced = await db.$transaction(
    async (tx) => {
      const user = await tx.user.upsert({
        where: { id: authUser.id },
        update: {
          email: authUser.email,
          role: UserRole.ADMIN,
          isActive: true,
          isDemo: false,
        },
        create: {
          id: authUser.id,
          email: authUser.email,
          role: UserRole.ADMIN,
          isActive: true,
          isDemo: false,
        },
      });

      const profile = await tx.profile.upsert({
        where: { userId: user.id },
        update: {
          fullName: input.fullName,
          ...(input.phone !== undefined ? { phone: normalizeOptional(input.phone) } : {}),
          ...(input.city !== undefined ? { city: normalizeOptional(input.city) } : {}),
          ...(input.state !== undefined ? { state: normalizeOptional(input.state) } : {}),
        },
        create: {
          userId: user.id,
          fullName: input.fullName,
          phone: normalizeOptional(input.phone) ?? null,
          city: normalizeOptional(input.city) ?? null,
          state: normalizeOptional(input.state) ?? null,
        },
      });

      return {
        id: user.id,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        isDemo: user.isDemo,
        profile: {
          fullName: profile.fullName,
          phone: profile.phone,
          city: profile.city,
          state: profile.state,
        },
      };
    },
    { maxWait: 10000, timeout: 15000 },
  );

  return { user: synced };
}

/**
 * One-time bootstrap entrypoint for provisioning the first ADMIN account cleanly
 * after verifying the user already exists in Supabase Auth with a confirmed email.
 */
export async function provisionInitialAdmin(
  input: ProvisionAdminRawInput,
  db: PrismaClient = prisma,
  deps: AdminBootstrapDeps = {},
) {
  return syncConfirmedAdminRecord(input, { requireNoExistingAdmin: true }, db, deps);
}

/**
 * Authorized Admin-only workflow for promoting an additional email-confirmed
 * Supabase Auth user to ADMIN once an initial Administrator already exists.
 */
export async function provisionSubsequentAdmin(
  input: ProvisionAdminRawInput,
  db: PrismaClient = prisma,
  deps: AdminBootstrapDeps = {},
) {
  return syncConfirmedAdminRecord(input, { requireNoExistingAdmin: false }, db, deps);
}
