import {
  NotificationType,
  Prisma,
  RequestStatus,
  UserRole,
  VerificationStatus,
  type PrismaClient,
} from '@prisma/client';
import { env, isSupabaseConfigured } from '../../config/env';
import { checkDatabaseHealth, prisma } from '../../config/prisma';
import { getSupabaseAdmin } from '../../config/supabase';
import { AppError } from '../../middleware/errorHandler';
import type { AuthenticatedUser } from '../../types/express';
import { createDeduplicatedNotification } from '../notifications/notificationTemplates';
import type {
  CreateCategoryInput,
  ListAdminCategoriesQuery,
  ListAdminDisposalRecordsQuery,
  ListAdminPartnersQuery,
  ListAdminRequestsQuery,
  ListAdminUsersQuery,
  ProvisionRecyclerInput,
  UpdateAdminUserStatusInput,
  UpdateCategoryInput,
  VerifyPartnerInput,
} from './admin.validation';

export interface SupabaseAdminOps {
  createAuthUser?: (input: {
    email: string;
    password: string;
    fullName: string;
  }) => Promise<{ id: string; email: string }>;
  deleteAuthUser?: (userId: string) => Promise<void>;
}

async function defaultCreateAuthUser(input: {
  email: string;
  password: string;
  fullName: string;
}): Promise<{ id: string; email: string }> {
  const client = getSupabaseAdmin();
  const { data, error } = await client.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    user_metadata: {
      full_name: input.fullName,
    },
  });

  if (error || !data.user) {
    const msg = error?.message ?? 'Unable to provision Supabase authentication account.';
    if (/already|registered|exists/i.test(msg)) {
      throw new AppError(409, 'EMAIL_EXISTS', msg);
    }
    throw new AppError(502, 'AUTH_PROVISION_FAILED', msg);
  }

  return {
    id: data.user.id,
    email: data.user.email ?? input.email,
  };
}

async function defaultDeleteAuthUser(userId: string): Promise<void> {
  const client = getSupabaseAdmin();
  await client.auth.admin.deleteUser(userId).catch(() => {});
}

export async function listAdminUsers(
  query: ListAdminUsersQuery,
  db: PrismaClient = prisma,
) {
  const search = query.search?.trim();
  const where: Prisma.UserWhereInput = {
    ...(query.role ? { role: query.role } : {}),
    ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    ...(search
      ? {
          OR: [
            { email: { contains: search, mode: 'insensitive' } },
            { profile: { fullName: { contains: search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [users, total] = await Promise.all([
    db.user.findMany({
      where,
      select: {
        id: true,
        email: true,
        role: true,
        isActive: true,
        isDemo: true,
        createdAt: true,
        profile: {
          select: {
            fullName: true,
            phone: true,
            city: true,
            state: true,
          },
        },
        partner: {
          select: {
            id: true,
            organizationName: true,
            verificationStatus: true,
          },
        },
        _count: {
          select: {
            ewasteItems: true,
            ewasteRequests: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.limit,
    }),
    db.user.count({ where }),
  ]);

  return {
    users,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function updateAdminUserStatus(
  targetUserId: string,
  actor: AuthenticatedUser,
  input: UpdateAdminUserStatusInput,
  db: PrismaClient = prisma,
) {
  if (targetUserId === actor.id && !input.isActive) {
    throw new AppError(
      400,
      'SELF_DEACTIVATION_FORBIDDEN',
      'Administrators cannot deactivate their own active account.',
    );
  }

  const existing = await db.user.findUnique({
    where: { id: targetUserId },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User account not found.');
  }

  await db.$transaction(
    async (tx) => {
      await tx.partner.updateMany({
        where: { userId: targetUserId },
        data: { isActive: input.isActive },
      });

      await tx.user.update({
        where: { id: targetUserId },
        data: { isActive: input.isActive },
      });
    },
    { maxWait: 10000, timeout: 15000 },
  );

  const user = await db.user.findUniqueOrThrow({
    where: { id: targetUserId },
    select: {
      id: true,
      email: true,
      role: true,
      isActive: true,
      isDemo: true,
      createdAt: true,
      profile: {
        select: {
          fullName: true,
          phone: true,
          city: true,
          state: true,
        },
      },
      partner: {
        select: {
          id: true,
          organizationName: true,
          verificationStatus: true,
        },
      },
    },
  });

  return { user };
}

const adminPartnerInclude = {
  user: {
    select: {
      id: true,
      email: true,
      isActive: true,
      profile: {
        select: { fullName: true, phone: true },
      },
    },
  },
  verifiedBy: {
    select: {
      id: true,
      email: true,
      profile: { select: { fullName: true } },
    },
  },
  partnerCategories: {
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
      category: { sortOrder: 'asc' as const },
    },
  },
  _count: {
    select: {
      requests: true,
      disposalRecords: true,
    },
  },
} satisfies Prisma.PartnerInclude;

type SelectedAdminPartner = Prisma.PartnerGetPayload<{ include: typeof adminPartnerInclude }>;

function serializeAdminPartner(partner: SelectedAdminPartner) {
  return {
    id: partner.id,
    userId: partner.userId,
    organizationName: partner.organizationName,
    registrationNumber: partner.registrationNumber,
    email: partner.email,
    phone: partner.phone,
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
    verificationStatus: partner.verificationStatus,
    verificationRemarks: partner.verificationRemarks,
    verifiedAt: partner.verifiedAt,
    isDemo: partner.isDemo,
    isActive: partner.isActive,
    owner: {
      id: partner.user.id,
      email: partner.user.email,
      isActive: partner.user.isActive,
      fullName: partner.user.profile?.fullName ?? partner.organizationName,
    },
    verifiedBy: partner.verifiedBy
      ? {
          id: partner.verifiedBy.id,
          email: partner.verifiedBy.email,
          fullName: partner.verifiedBy.profile?.fullName ?? partner.verifiedBy.email,
        }
      : null,
    categories: partner.partnerCategories.map((pc) => pc.category),
    stats: {
      requestCount: partner._count.requests,
      disposalRecordCount: partner._count.disposalRecords,
    },
    createdAt: partner.createdAt,
    updatedAt: partner.updatedAt,
  };
}

export async function listAdminPartners(
  query: ListAdminPartnersQuery,
  db: PrismaClient = prisma,
) {
  const search = query.search?.trim();
  const where: Prisma.PartnerWhereInput = {
    ...(query.verificationStatus ? { verificationStatus: query.verificationStatus } : {}),
    ...(query.isDemo !== undefined ? { isDemo: query.isDemo } : {}),
    ...(search
      ? {
          OR: [
            { organizationName: { contains: search, mode: 'insensitive' } },
            { city: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
            { registrationNumber: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [rows, total] = await Promise.all([
    db.partner.findMany({
      where,
      include: adminPartnerInclude,
      orderBy: [{ verificationStatus: 'asc' }, { createdAt: 'desc' }],
      skip,
      take: query.limit,
    }),
    db.partner.count({ where }),
  ]);

  return {
    partners: rows.map(serializeAdminPartner),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function provisionRecyclerAccount(
  actor: AuthenticatedUser,
  input: ProvisionRecyclerInput,
  db: PrismaClient = prisma,
  supabaseOps: SupabaseAdminOps = {},
) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const existingUser = await db.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  });

  if (existingUser) {
    throw new AppError(
      409,
      'EMAIL_EXISTS',
      'An account with this email address already exists.',
    );
  }

  const uniqueCategoryIds = [...new Set(input.categoryIds)];
  const activeCategoryCount = await db.ewasteCategory.count({
    where: {
      id: { in: uniqueCategoryIds },
      isActive: true,
    },
  });

  if (activeCategoryCount !== uniqueCategoryIds.length) {
    throw new AppError(
      400,
      'INVALID_CATEGORY',
      'One or more selected e-waste categories do not exist or are inactive.',
    );
  }

  const createAuthUser = supabaseOps.createAuthUser ?? defaultCreateAuthUser;
  const deleteAuthUser = supabaseOps.deleteAuthUser ?? defaultDeleteAuthUser;

  const createdAuth = await createAuthUser({
    email: normalizedEmail,
    password: input.temporaryPassword,
    fullName: input.fullName.trim(),
  });

  const normalizedAreas = [...new Set(input.serviceAreas.map((s) => s.trim()).filter(Boolean))];
  const verifiedNow =
    input.initialVerificationStatus === VerificationStatus.VERIFIED ? new Date() : null;

  try {
    const createdPartnerId = await db.$transaction(
      async (tx) => {
        await tx.user.create({
          data: {
            id: createdAuth.id,
            email: normalizedEmail,
            role: UserRole.RECYCLER,
            isActive: true,
            isDemo: false,
          },
        });

        await tx.profile.create({
          data: {
            userId: createdAuth.id,
            fullName: input.fullName.trim(),
            phone: input.phone.trim(),
            addressLine: input.address.trim(),
            city: input.city.trim(),
            state: input.state.trim(),
            postalCode: input.postalCode.trim(),
            latitude: input.latitude ?? null,
            longitude: input.longitude ?? null,
          },
        });

        const createdPartner = await tx.partner.create({
          data: {
            userId: createdAuth.id,
            organizationName: input.organizationName.trim(),
            registrationNumber: input.registrationNumber?.trim() || null,
            email: normalizedEmail,
            phone: input.phone.trim(),
            address: input.address.trim(),
            city: input.city.trim(),
            state: input.state.trim(),
            postalCode: input.postalCode.trim(),
            latitude: input.latitude ?? null,
            longitude: input.longitude ?? null,
            serviceAreas: normalizedAreas,
            supportsPickup: input.supportsPickup,
            supportsDropoff: input.supportsDropoff,
            operatingHours: input.operatingHours?.trim() || null,
            verificationStatus: input.initialVerificationStatus,
            verificationRemarks: input.verificationRemarks?.trim() || null,
            verifiedAt: verifiedNow,
            verifiedById: verifiedNow ? actor.id : null,
            isDemo: false,
            isActive: true,
          },
        });

        await tx.partnerCategory.createMany({
          data: uniqueCategoryIds.map((categoryId) => ({
            partnerId: createdPartner.id,
            categoryId,
          })),
        });

        await createDeduplicatedNotification(tx, {
          userId: createdAuth.id,
          requestId: null,
          title: 'Partner Account Provisioned',
          message: `Your recycler account for ${input.organizationName.trim()} is active with status ${input.initialVerificationStatus}.`,
          type: NotificationType.PARTNER_VERIFICATION,
        });

        return createdPartner.id;
      },
      { maxWait: 10000, timeout: 20000 },
    );

    const partner = await db.partner.findUniqueOrThrow({
      where: { id: createdPartnerId },
      include: adminPartnerInclude,
    });

    return {
      partner: serializeAdminPartner(partner),
    };
  } catch (err) {
    await deleteAuthUser(createdAuth.id);
    throw err;
  }
}

export async function verifyAdminPartner(
  partnerId: string,
  actor: AuthenticatedUser,
  input: VerifyPartnerInput,
  db: PrismaClient = prisma,
) {
  const existing = await db.partner.findUnique({
    where: { id: partnerId },
    select: {
      id: true,
      userId: true,
      organizationName: true,
      verificationStatus: true,
      verifiedAt: true,
    },
  });

  if (!existing) {
    throw new AppError(404, 'PARTNER_NOT_FOUND', 'Partner organisation not found.');
  }

  const remarks = input.verificationRemarks?.trim() || null;
  const isVerified = input.verificationStatus === VerificationStatus.VERIFIED;

  await db.$transaction(
    async (tx) => {
      await tx.partner.update({
        where: { id: existing.id },
        data: {
          verificationStatus: input.verificationStatus,
          verificationRemarks: remarks,
          verifiedAt: isVerified ? new Date() : null,
          verifiedById: actor.id,
        },
      });

      await createDeduplicatedNotification(tx, {
        userId: existing.userId,
        requestId: null,
        title: `Partner Verification: ${input.verificationStatus}`,
        message: remarks
          ? `${existing.organizationName} verification status updated to ${input.verificationStatus}. Remarks: ${remarks}`
          : `${existing.organizationName} verification status updated to ${input.verificationStatus}.`,
        type: NotificationType.PARTNER_VERIFICATION,
      });
    },
    { maxWait: 10000, timeout: 15000 },
  );

  const updatedPartner = await db.partner.findUniqueOrThrow({
    where: { id: existing.id },
    include: adminPartnerInclude,
  });

  return {
    partner: serializeAdminPartner(updatedPartner),
  };
}

export async function listAdminCategories(
  query: ListAdminCategoriesQuery,
  db: PrismaClient = prisma,
) {
  const search = query.search?.trim();
  const where: Prisma.EwasteCategoryWhereInput = {
    ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { slug: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const categories = await db.ewasteCategory.findMany({
    where,
    include: {
      _count: {
        select: {
          items: true,
          partnerCategories: true,
        },
      },
    },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });

  return { categories };
}

export async function createAdminCategory(
  input: CreateCategoryInput,
  db: PrismaClient = prisma,
) {
  const duplicate = await db.ewasteCategory.findFirst({
    where: {
      OR: [
        { name: { equals: input.name.trim(), mode: 'insensitive' } },
        { slug: input.slug.trim().toLowerCase() },
      ],
    },
    select: { id: true },
  });

  if (duplicate) {
    throw new AppError(
      409,
      'CONFLICT',
      'A category with the same name or slug already exists.',
    );
  }

  const category = await db.ewasteCategory.create({
    data: {
      name: input.name.trim(),
      slug: input.slug.trim().toLowerCase(),
      description: input.description.trim(),
      isBatteryCategory: input.isBatteryCategory,
      handlingInstructions: input.handlingInstructions.trim(),
      preparationSteps: input.preparationSteps.trim(),
      disposalRoute: input.disposalRoute.trim(),
      specialPrecautions: input.specialPrecautions.trim(),
      isActive: input.isActive,
      sortOrder: input.sortOrder,
    },
  });

  return { category };
}

export async function updateAdminCategory(
  categoryId: string,
  input: UpdateCategoryInput,
  db: PrismaClient = prisma,
) {
  const existing = await db.ewasteCategory.findUnique({
    where: { id: categoryId },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'E-waste category not found.');
  }

  if (input.name !== undefined || input.slug !== undefined) {
    const orFilters: Prisma.EwasteCategoryWhereInput[] = [];
    if (input.name !== undefined) {
      orFilters.push({ name: { equals: input.name.trim(), mode: 'insensitive' } });
    }
    if (input.slug !== undefined) {
      orFilters.push({ slug: input.slug.trim().toLowerCase() });
    }
    const conflict = await db.ewasteCategory.findFirst({
      where: {
        id: { not: categoryId },
        OR: orFilters,
      },
      select: { id: true },
    });
    if (conflict) {
      throw new AppError(
        409,
        'CONFLICT',
        'Another category already uses that name or slug.',
      );
    }
  }

  const category = await db.ewasteCategory.update({
    where: { id: categoryId },
    data: {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.slug !== undefined ? { slug: input.slug.trim().toLowerCase() } : {}),
      ...(input.description !== undefined ? { description: input.description.trim() } : {}),
      ...(input.isBatteryCategory !== undefined
        ? { isBatteryCategory: input.isBatteryCategory }
        : {}),
      ...(input.handlingInstructions !== undefined
        ? { handlingInstructions: input.handlingInstructions.trim() }
        : {}),
      ...(input.preparationSteps !== undefined
        ? { preparationSteps: input.preparationSteps.trim() }
        : {}),
      ...(input.disposalRoute !== undefined
        ? { disposalRoute: input.disposalRoute.trim() }
        : {}),
      ...(input.specialPrecautions !== undefined
        ? { specialPrecautions: input.specialPrecautions.trim() }
        : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
    },
  });

  return { category };
}

export async function listAdminRequests(
  query: ListAdminRequestsQuery,
  db: PrismaClient = prisma,
) {
  const search = query.search?.trim();
  const createdFilter: Prisma.DateTimeFilter<'EwasteRequest'> = {};
  if (query.from) createdFilter.gte = new Date(`${query.from}T00:00:00.000Z`);
  if (query.to) createdFilter.lte = new Date(`${query.to}T23:59:59.999Z`);

  const where: Prisma.EwasteRequestWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.partnerId ? { partnerId: query.partnerId } : {}),
    ...(query.collectionMode ? { collectionMode: query.collectionMode } : {}),
    ...(query.categoryId ? { item: { categoryId: query.categoryId } } : {}),
    ...(query.from || query.to ? { createdAt: createdFilter } : {}),
    ...(search
      ? {
          OR: [
            { requestNumber: { contains: search, mode: 'insensitive' } },
            { item: { itemName: { contains: search, mode: 'insensitive' } } },
            { partner: { organizationName: { contains: search, mode: 'insensitive' } } },
            { user: { profile: { fullName: { contains: search, mode: 'insensitive' } } } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [requests, total] = await Promise.all([
    db.ewasteRequest.findMany({
      where,
      select: {
        id: true,
        requestNumber: true,
        collectionMode: true,
        preferredDate: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        user: {
          select: {
            id: true,
            email: true,
            profile: { select: { fullName: true, city: true } },
          },
        },
        item: {
          select: {
            id: true,
            itemName: true,
            quantity: true,
            condition: true,
            category: {
              select: { id: true, name: true, slug: true, isBatteryCategory: true },
            },
          },
        },
        partner: {
          select: {
            id: true,
            organizationName: true,
            city: true,
            verificationStatus: true,
            isDemo: true,
          },
        },
        disposalRecord: {
          select: {
            id: true,
            outcomeStatus: true,
            actualQuantity: true,
            weightKg: true,
            isVerifiedData: true,
            handoverConfirmedAt: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.limit,
    }),
    db.ewasteRequest.count({ where }),
  ]);

  return {
    requests,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function listAdminDisposalRecords(
  query: ListAdminDisposalRecordsQuery,
  db: PrismaClient = prisma,
) {
  const dateFilter: Prisma.DateTimeFilter<'DisposalRecord'> = {};
  if (query.from) dateFilter.gte = new Date(`${query.from}T00:00:00.000Z`);
  if (query.to) dateFilter.lte = new Date(`${query.to}T23:59:59.999Z`);

  const where: Prisma.DisposalRecordWhereInput = {
    ...(query.outcomeStatus ? { outcomeStatus: query.outcomeStatus } : {}),
    ...(query.partnerId ? { partnerId: query.partnerId } : {}),
    ...(query.isVerifiedData !== undefined ? { isVerifiedData: query.isVerifiedData } : {}),
    ...(query.from || query.to ? { handoverConfirmedAt: dateFilter } : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [records, total] = await Promise.all([
    db.disposalRecord.findMany({
      where,
      include: {
        request: {
          select: {
            id: true,
            requestNumber: true,
            status: true,
            collectionMode: true,
            item: {
              select: {
                itemName: true,
                quantity: true,
                category: {
                  select: { id: true, name: true, isBatteryCategory: true },
                },
              },
            },
          },
        },
        partner: {
          select: {
            id: true,
            organizationName: true,
            city: true,
            verificationStatus: true,
            isDemo: true,
          },
        },
        confirmedBy: {
          select: {
            id: true,
            email: true,
            profile: { select: { fullName: true } },
          },
        },
      },
      orderBy: { handoverConfirmedAt: 'desc' },
      skip,
      take: query.limit,
    }),
    db.disposalRecord.count({ where }),
  ]);

  return {
    disposalRecords: records,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getAdminAnalytics(db: PrismaClient = prisma) {
  const [
    userCountsByRole,
    activeUsers,
    partnerCountsByStatus,
    demoPartners,
    requestCountsByStatus,
    verifiedDisposalRecords,
    requestsForAggregation,
    categories,
    partners,
  ] = await Promise.all([
    db.user.groupBy({ by: ['role'], _count: { _all: true } }),
    db.user.count({ where: { isActive: true } }),
    db.partner.groupBy({ by: ['verificationStatus'], _count: { _all: true } }),
    db.partner.count({ where: { isDemo: true } }),
    db.ewasteRequest.groupBy({ by: ['status'], _count: { _all: true } }),
    db.disposalRecord.count({ where: { isVerifiedData: true } }),
    db.ewasteRequest.findMany({
      select: {
        status: true,
        partnerId: true,
        createdAt: true,
        item: {
          select: {
            categoryId: true,
          },
        },
      },
    }),
    db.ewasteCategory.findMany({
      select: { id: true, name: true, isBatteryCategory: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    }),
    db.partner.findMany({
      select: {
        id: true,
        organizationName: true,
        city: true,
        verificationStatus: true,
        isDemo: true,
      },
    }),
  ]);

  const roleMap = new Map(userCountsByRole.map((r) => [r.role, r._count._all]));
  const totalUsers = userCountsByRole.reduce((acc, r) => acc + r._count._all, 0);

  const partnerStatusMap = new Map(
    partnerCountsByStatus.map((p) => [p.verificationStatus, p._count._all]),
  );

  const statusMap = new Map(requestCountsByStatus.map((s) => [s.status, s._count._all]));
  const totalRequests = requestCountsByStatus.reduce((acc, s) => acc + s._count._all, 0);
  const pendingRequests =
    (statusMap.get(RequestStatus.SUBMITTED) ?? 0) +
    (statusMap.get(RequestStatus.UNDER_REVIEW) ?? 0);
  const activeRequests =
    (statusMap.get(RequestStatus.ACCEPTED) ?? 0) +
    (statusMap.get(RequestStatus.PICKUP_SCHEDULED) ?? 0) +
    (statusMap.get(RequestStatus.COLLECTED) ?? 0) +
    (statusMap.get(RequestStatus.RECEIVED) ?? 0) +
    (statusMap.get(RequestStatus.PROCESSING) ?? 0);
  const completedHandovers = statusMap.get(RequestStatus.COMPLETED) ?? 0;

  const categoryCountMap = new Map<string, number>();
  const monthlyMap = new Map<string, { month: string; totalRequests: number; completedRequests: number }>();
  const partnerTotalsMap = new Map<string, { total: number; completed: number; active: number }>();

  for (const req of requestsForAggregation) {
    categoryCountMap.set(
      req.item.categoryId,
      (categoryCountMap.get(req.item.categoryId) ?? 0) + 1,
    );

    const monthKey = req.createdAt.toISOString().slice(0, 7);
    const monthEntry = monthlyMap.get(monthKey) ?? {
      month: monthKey,
      totalRequests: 0,
      completedRequests: 0,
    };
    monthEntry.totalRequests += 1;
    if (req.status === RequestStatus.COMPLETED) {
      monthEntry.completedRequests += 1;
    }
    monthlyMap.set(monthKey, monthEntry);

    const pEntry = partnerTotalsMap.get(req.partnerId) ?? {
      total: 0,
      completed: 0,
      active: 0,
    };
    pEntry.total += 1;
    if (req.status === RequestStatus.COMPLETED) {
      pEntry.completed += 1;
    } else if (
      req.status !== RequestStatus.REJECTED &&
      req.status !== RequestStatus.CANCELLED
    ) {
      pEntry.active += 1;
    }
    partnerTotalsMap.set(req.partnerId, pEntry);
  }

  const requestsByCategory = categories.map((cat) => ({
    categoryId: cat.id,
    categoryName: cat.name,
    isBatteryCategory: cat.isBatteryCategory,
    count: categoryCountMap.get(cat.id) ?? 0,
  }));

  const monthlyTrends = Array.from(monthlyMap.values()).sort((a, b) =>
    a.month.localeCompare(b.month),
  );

  const partnerActivity = partners
    .map((p) => {
      const counts = partnerTotalsMap.get(p.id) ?? { total: 0, completed: 0, active: 0 };
      return {
        partnerId: p.id,
        organizationName: p.organizationName,
        city: p.city,
        verificationStatus: p.verificationStatus,
        isDemo: p.isDemo,
        totalRequests: counts.total,
        activeRequests: counts.active,
        completedRequests: counts.completed,
      };
    })
    .sort((a, b) => b.totalRequests - a.totalRequests);

  const requestsByStatus = Object.values(RequestStatus).map((status) => ({
    status,
    count: statusMap.get(status) ?? 0,
  }));

  return {
    summary: {
      totalUsers,
      activeUsers,
      citizenCount: roleMap.get(UserRole.CITIZEN) ?? 0,
      recyclerCount: roleMap.get(UserRole.RECYCLER) ?? 0,
      adminCount: roleMap.get(UserRole.ADMIN) ?? 0,
      totalRequests,
      pendingRequests,
      activeRequests,
      completedHandovers,
      rejectedRequests: statusMap.get(RequestStatus.REJECTED) ?? 0,
      cancelledRequests: statusMap.get(RequestStatus.CANCELLED) ?? 0,
      verifiedPartners: partnerStatusMap.get(VerificationStatus.VERIFIED) ?? 0,
      pendingPartners: partnerStatusMap.get(VerificationStatus.PENDING) ?? 0,
      demoPartners,
      verifiedDisposalRecords,
    },
    requestsByCategory,
    requestsByStatus,
    monthlyTrends,
    partnerActivity,
    methodologyNote:
      'All analytics counts represent verified PostgreSQL database records only. Demo partner activity is explicitly flagged (isDemo) and E-Cycle does not extrapolate unverified CO2 savings or trees saved.',
  };
}

export async function getAdminSystemStatus(db: PrismaClient = prisma) {
  const [dbHealth, totalUsers, totalCategories, activeCategories, totalPartners, totalRequests, totalDisposalRecords] =
    await Promise.all([
      checkDatabaseHealth(),
      db.user.count(),
      db.ewasteCategory.count(),
      db.ewasteCategory.count({ where: { isActive: true } }),
      db.partner.count(),
      db.ewasteRequest.count(),
      db.disposalRecord.count(),
    ]);

  return {
    system: {
      environment: env.NODE_ENV,
      databaseStatus: dbHealth.status,
      supabaseConfigured: isSupabaseConfigured(),
      timestamp: new Date().toISOString(),
      counts: {
        users: totalUsers,
        categories: totalCategories,
        activeCategories,
        partners: totalPartners,
        requests: totalRequests,
        disposalRecords: totalDisposalRecords,
      },
    },
  };
}
