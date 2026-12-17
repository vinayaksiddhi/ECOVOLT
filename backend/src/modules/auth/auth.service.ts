import { UserRole, type PrismaClient } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import type { AuthenticatedUser, JwtClaims } from '../../types/express';
import type { SyncProfileInput, UpdateProfileInput } from './auth.validation';

function normalizeOptional(value?: string): string | null | undefined {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function syncCitizenProfile(
  claims: JwtClaims,
  input: SyncProfileInput,
  db: PrismaClient = prisma,
): Promise<AuthenticatedUser> {
  return db.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({ where: { id: claims.id } });
    if (existing && !existing.isActive) {
      throw new AppError(403, 'ACCOUNT_DISABLED', 'This account has been deactivated.');
    }

    const user = await tx.user.upsert({
      where: { id: claims.id },
      update: {
        email: claims.email,
      },
      create: {
        id: claims.id,
        email: claims.email,
        role: UserRole.CITIZEN,
        isActive: true,
        isDemo: false,
      },
    });

    await tx.profile.upsert({
      where: { userId: user.id },
      update: {
        fullName: input.fullName,
        ...(input.phone !== undefined ? { phone: normalizeOptional(input.phone) } : {}),
        ...(input.addressLine !== undefined
          ? { addressLine: normalizeOptional(input.addressLine) }
          : {}),
        ...(input.city !== undefined ? { city: normalizeOptional(input.city) } : {}),
        ...(input.state !== undefined ? { state: normalizeOptional(input.state) } : {}),
        ...(input.postalCode !== undefined
          ? { postalCode: normalizeOptional(input.postalCode) }
          : {}),
        ...(input.latitude !== undefined ? { latitude: input.latitude } : {}),
        ...(input.longitude !== undefined ? { longitude: input.longitude } : {}),
      },
      create: {
        userId: user.id,
        fullName: input.fullName,
        phone: normalizeOptional(input.phone) ?? null,
        addressLine: normalizeOptional(input.addressLine) ?? null,
        city: normalizeOptional(input.city) ?? null,
        state: normalizeOptional(input.state) ?? null,
        postalCode: normalizeOptional(input.postalCode) ?? null,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
      },
    });

    const hydrated = await tx.user.findUniqueOrThrow({
      where: { id: user.id },
      include: { profile: true, partner: true },
    });

    return hydrated;
  }, { maxWait: 10000, timeout: 15000 });
}

export async function updateUserProfile(
  userId: string,
  fallbackName: string,
  input: UpdateProfileInput,
  db: PrismaClient = prisma,
) {
  return db.profile.upsert({
    where: { userId },
    update: {
      ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
      ...(input.phone !== undefined ? { phone: normalizeOptional(input.phone) } : {}),
      ...(input.addressLine !== undefined
        ? { addressLine: normalizeOptional(input.addressLine) }
        : {}),
      ...(input.city !== undefined ? { city: normalizeOptional(input.city) } : {}),
      ...(input.state !== undefined ? { state: normalizeOptional(input.state) } : {}),
      ...(input.postalCode !== undefined ? { postalCode: normalizeOptional(input.postalCode) } : {}),
      ...(input.latitude !== undefined ? { latitude: input.latitude } : {}),
      ...(input.longitude !== undefined ? { longitude: input.longitude } : {}),
    },
    create: {
      userId,
      fullName: input.fullName ?? fallbackName,
      phone: normalizeOptional(input.phone) ?? null,
      addressLine: normalizeOptional(input.addressLine) ?? null,
      city: normalizeOptional(input.city) ?? null,
      state: normalizeOptional(input.state) ?? null,
      postalCode: normalizeOptional(input.postalCode) ?? null,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
    },
  });
}
