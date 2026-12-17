import {
  CollectionMode,
  DisposalOutcome,
  NotificationType,
  Prisma,
  RequestStatus,
  ScheduleStatus,
  UserRole,
  VerificationStatus,
  type PrismaClient,
} from '@prisma/client';
import { prisma } from '../../config/prisma';
import { assertValidRequestTransition } from '../../domain/requestLifecycle';
import { AppError } from '../../middleware/errorHandler';
import type { AuthenticatedUser } from '../../types/express';
import {
  buildLifecycleNotificationContent,
  createDeduplicatedNotification,
} from '../notifications/notificationTemplates';
import { signStoredImagePath, type StorageOps } from '../uploads/uploads.service';
import type {
  ListRecyclerRequestsQuery,
  ListRecyclerSchedulesQuery,
  SchedulePickupInput,
  UpdateDisposalRecordInput,
  UpdateRecyclerProfileInput,
  UpdateRecyclerStatusInput,
} from './recycler.validation';

const ACTIVE_COORDINATION_STATUSES: readonly RequestStatus[] = [
  RequestStatus.ACCEPTED,
  RequestStatus.PICKUP_SCHEDULED,
  RequestStatus.COLLECTED,
  RequestStatus.RECEIVED,
  RequestStatus.PROCESSING,
  RequestStatus.COMPLETED,
];

const partnerInclude = {
  partnerCategories: {
    where: {
      category: { isActive: true },
    },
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
      category: {
        sortOrder: 'asc' as const,
      },
    },
  },
} satisfies Prisma.PartnerInclude;

type SelectedRecyclerPartner = Prisma.PartnerGetPayload<{ include: typeof partnerInclude }>;

const recyclerRequestInclude = {
  user: {
    select: {
      id: true,
      profile: {
        select: {
          fullName: true,
          phone: true,
          city: true,
        },
      },
    },
  },
  item: {
    select: {
      id: true,
      itemName: true,
      quantity: true,
      description: true,
      condition: true,
      imagePath: true,
      approxAddress: true,
      latitude: true,
      longitude: true,
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
          isBatteryCategory: true,
        },
      },
    },
  },
  partner: {
    select: {
      id: true,
      organizationName: true,
      address: true,
      city: true,
      state: true,
      postalCode: true,
      phone: true,
      email: true,
      supportsPickup: true,
      supportsDropoff: true,
      verificationStatus: true,
      isDemo: true,
    },
  },
  pickupSchedule: true,
  disposalRecord: true,
  statusHistory: {
    orderBy: { createdAt: 'asc' as const },
    include: {
      changedBy: {
        select: {
          id: true,
          role: true,
          profile: {
            select: { fullName: true },
          },
        },
      },
    },
  },
} satisfies Prisma.EwasteRequestInclude;

type SelectedRecyclerRequest = Prisma.EwasteRequestGetPayload<{
  include: typeof recyclerRequestInclude;
}>;

function serializePartnerProfile(partner: SelectedRecyclerPartner) {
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
    isVerified: partner.verificationStatus === VerificationStatus.VERIFIED,
    categories: partner.partnerCategories.map((pc) => pc.category),
    createdAt: partner.createdAt,
    updatedAt: partner.updatedAt,
  };
}

async function hydrateRecyclerRequest(
  req: SelectedRecyclerRequest,
  storageOps: StorageOps = {},
) {
  const signedImageUrl = await signStoredImagePath(req.item.imagePath, storageOps);
  const canSeeCitizenPhone = ACTIVE_COORDINATION_STATUSES.includes(req.status);

  return {
    id: req.id,
    requestNumber: req.requestNumber,
    userId: req.userId,
    itemId: req.itemId,
    partnerId: req.partnerId,
    collectionMode: req.collectionMode,
    preferredDate: req.preferredDate,
    pickupAddress: req.pickupAddress,
    latitude: req.latitude,
    longitude: req.longitude,
    userNotes: req.userNotes,
    status: req.status,
    rejectionReason: req.rejectionReason,
    cancellationReason: req.cancellationReason,
    createdAt: req.createdAt,
    updatedAt: req.updatedAt,
    citizen: {
      fullName: req.user?.profile?.fullName ?? 'Citizen',
      city: req.user?.profile?.city ?? null,
      phone: canSeeCitizenPhone ? (req.user?.profile?.phone ?? null) : null,
    },
    item: {
      ...req.item,
      imageUrl: signedImageUrl,
    },
    partner: req.partner,
    pickupSchedule: req.pickupSchedule,
    disposalRecord: req.disposalRecord,
    statusHistory: req.statusHistory.map((h) => ({
      id: h.id,
      fromStatus: h.fromStatus,
      toStatus: h.toStatus,
      changedById: h.changedById,
      actorRole: h.actorRole,
      actorName: h.changedBy?.profile?.fullName ?? h.actorRole,
      remarks: h.remarks,
      createdAt: h.createdAt,
    })),
  };
}

async function requireLinkedPartner(actor: AuthenticatedUser, db: PrismaClient) {
  if (actor.role !== UserRole.RECYCLER) {
    throw new AppError(403, 'FORBIDDEN', 'Only recycler accounts can access partner resources.');
  }

  const partner = await db.partner.findUnique({
    where: { userId: actor.id },
    include: partnerInclude,
  });

  if (!partner) {
    throw new AppError(
      404,
      'PARTNER_NOT_LINKED',
      'No recycler partner profile is linked to this account. Contact an administrator.',
    );
  }

  return partner;
}

function assertVerifiedActivePartner(partner: {
  isActive: boolean;
  verificationStatus: VerificationStatus;
}): void {
  if (!partner.isActive || partner.verificationStatus !== VerificationStatus.VERIFIED) {
    throw new AppError(
      403,
      'PARTNER_NOT_VERIFIED',
      'Only active, verified partner organisations can process disposal requests or schedule pickups.',
    );
  }
}

export async function getRecyclerProfile(
  actor: AuthenticatedUser,
  db: PrismaClient = prisma,
) {
  const partner = await requireLinkedPartner(actor, db);
  return serializePartnerProfile(partner);
}

export async function updateRecyclerProfile(
  actor: AuthenticatedUser,
  input: UpdateRecyclerProfileInput,
  db: PrismaClient = prisma,
) {
  const existing = await requireLinkedPartner(actor, db);
  const uniqueCategoryIds = input.categoryIds ? [...new Set(input.categoryIds)] : null;

  if (uniqueCategoryIds) {
    const validCount = await db.ewasteCategory.count({
      where: {
        id: { in: uniqueCategoryIds },
        isActive: true,
      },
    });
    if (validCount !== uniqueCategoryIds.length) {
      throw new AppError(
        400,
        'INVALID_CATEGORY',
        'One or more selected categories do not exist or are inactive.',
      );
    }
  }

  const normalizedServiceAreas = input.serviceAreas
    ? [...new Set(input.serviceAreas.map((area) => area.trim()).filter(Boolean))]
    : undefined;

  await db.$transaction(
    async (tx) => {
      await tx.partner.update({
        where: { id: existing.id },
        data: {
          organizationName: input.organizationName.trim(),
          registrationNumber:
            input.registrationNumber !== undefined
              ? input.registrationNumber?.trim() || null
              : existing.registrationNumber,
          email: input.email.trim(),
          phone: input.phone.trim(),
          address: input.address.trim(),
          city: input.city.trim(),
          state: input.state.trim(),
          postalCode: input.postalCode.trim(),
          latitude: input.latitude !== undefined ? input.latitude : existing.latitude,
          longitude: input.longitude !== undefined ? input.longitude : existing.longitude,
          ...(normalizedServiceAreas !== undefined
            ? { serviceAreas: normalizedServiceAreas }
            : {}),
          supportsPickup: input.supportsPickup,
          supportsDropoff: input.supportsDropoff,
          operatingHours:
            input.operatingHours !== undefined
              ? input.operatingHours?.trim() || null
              : existing.operatingHours,
        },
      });

      if (uniqueCategoryIds) {
        await tx.partnerCategory.deleteMany({
          where: { partnerId: existing.id },
        });
        await tx.partnerCategory.createMany({
          data: uniqueCategoryIds.map((categoryId) => ({
            partnerId: existing.id,
            categoryId,
          })),
        });
      }
    },
    { maxWait: 10000, timeout: 15000 },
  );

  const updated = await db.partner.findUniqueOrThrow({
    where: { id: existing.id },
    include: partnerInclude,
  });

  return serializePartnerProfile(updated);
}

export async function listRecyclerRequests(
  actor: AuthenticatedUser,
  query: ListRecyclerRequestsQuery,
  db: PrismaClient = prisma,
  storageOps: StorageOps = {},
) {
  const partner = await requireLinkedPartner(actor, db);
  const searchTerm = query.search?.trim();

  const where: Prisma.EwasteRequestWhereInput = {
    partnerId: partner.id,
    ...(query.status ? { status: query.status } : {}),
    ...(query.collectionMode ? { collectionMode: query.collectionMode } : {}),
    ...(searchTerm
      ? {
          OR: [
            { requestNumber: { contains: searchTerm, mode: 'insensitive' } },
            { item: { itemName: { contains: searchTerm, mode: 'insensitive' } } },
            { user: { profile: { fullName: { contains: searchTerm, mode: 'insensitive' } } } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [rows, total, groupedCounts] = await Promise.all([
    db.ewasteRequest.findMany({
      where,
      include: recyclerRequestInclude,
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.limit,
    }),
    db.ewasteRequest.count({ where }),
    db.ewasteRequest.groupBy({
      by: ['status'],
      where: { partnerId: partner.id },
      _count: { _all: true },
    }),
  ]);

  const byStatus: Record<string, number> = {};
  let totalAll = 0;
  for (const bucket of groupedCounts) {
    byStatus[bucket.status] = bucket._count._all;
    totalAll += bucket._count._all;
  }

  const requests = await Promise.all(rows.map((row) => hydrateRecyclerRequest(row, storageOps)));

  return {
    requests,
    summary: {
      total: totalAll,
      incoming: (byStatus.SUBMITTED ?? 0) + (byStatus.UNDER_REVIEW ?? 0),
      accepted: byStatus.ACCEPTED ?? 0,
      pickupScheduled: byStatus.PICKUP_SCHEDULED ?? 0,
      inCollectionOrFacility:
        (byStatus.COLLECTED ?? 0) + (byStatus.RECEIVED ?? 0) + (byStatus.PROCESSING ?? 0),
      completed: byStatus.COMPLETED ?? 0,
      rejected: byStatus.REJECTED ?? 0,
      cancelled: byStatus.CANCELLED ?? 0,
    },
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getRecyclerRequestById(
  requestId: string,
  actor: AuthenticatedUser,
  db: PrismaClient = prisma,
  storageOps: StorageOps = {},
) {
  const partner = await requireLinkedPartner(actor, db);

  const request = await db.ewasteRequest.findUnique({
    where: { id: requestId },
    include: recyclerRequestInclude,
  });

  if (!request) {
    throw new AppError(404, 'REQUEST_NOT_FOUND', 'Disposal request not found.');
  }

  if (request.partnerId !== partner.id) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'You do not have permission to access another partner’s request.',
    );
  }

  return hydrateRecyclerRequest(request, storageOps);
}

function defaultOutcomeForStatus(status: RequestStatus): DisposalOutcome {
  if (status === RequestStatus.COMPLETED) return DisposalOutcome.SAFELY_DISPOSED;
  if (status === RequestStatus.PROCESSING) return DisposalOutcome.PROCESSING;
  return DisposalOutcome.HANDED_OVER;
}

export async function updateRecyclerRequestStatus(
  requestId: string,
  actor: AuthenticatedUser,
  input: UpdateRecyclerStatusInput,
  db: PrismaClient = prisma,
  storageOps: StorageOps = {},
) {
  const partner = await requireLinkedPartner(actor, db);
  assertVerifiedActivePartner(partner);

  await db.$transaction(
    async (tx) => {
      const existing = await tx.ewasteRequest.findUnique({
        where: { id: requestId },
        include: {
          item: { select: { quantity: true, itemName: true } },
          pickupSchedule: { select: { id: true, status: true } },
          disposalRecord: true,
        },
      });

      if (!existing) {
        throw new AppError(404, 'REQUEST_NOT_FOUND', 'Disposal request not found.');
      }

      if (existing.partnerId !== partner.id) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'You do not have permission to update another partner’s request.',
        );
      }

      assertValidRequestTransition({
        fromStatus: existing.status,
        toStatus: input.status,
        actorRole: actor.role,
        collectionMode: existing.collectionMode,
        rejectionReason: input.rejectionReason,
      });

      const trimmedRemarks = input.remarks?.trim() || null;
      const trimmedRejectionReason =
        input.status === RequestStatus.REJECTED ? input.rejectionReason?.trim() || null : undefined;

      await tx.ewasteRequest.update({
        where: { id: existing.id },
        data: {
          status: input.status,
          ...(trimmedRejectionReason !== undefined
            ? { rejectionReason: trimmedRejectionReason }
            : {}),
        },
      });

      if (
        (input.status === RequestStatus.COLLECTED ||
          input.status === RequestStatus.RECEIVED ||
          input.status === RequestStatus.COMPLETED) &&
        existing.pickupSchedule &&
        existing.pickupSchedule.status !== ScheduleStatus.COMPLETED &&
        existing.pickupSchedule.status !== ScheduleStatus.CANCELLED
      ) {
        await tx.pickupSchedule.update({
          where: { id: existing.pickupSchedule.id },
          data: { status: ScheduleStatus.COMPLETED },
        });
      }

      const recordsDisposal =
        input.status === RequestStatus.RECEIVED ||
        input.status === RequestStatus.PROCESSING ||
        input.status === RequestStatus.COMPLETED;

      if (recordsDisposal) {
        const details = input.disposalDetails;
        const nextOutcome =
          details?.outcomeStatus ??
          (existing.disposalRecord?.outcomeStatus &&
          input.status !== RequestStatus.COMPLETED &&
          input.status !== RequestStatus.PROCESSING
            ? existing.disposalRecord.outcomeStatus
            : defaultOutcomeForStatus(input.status));

        if (!existing.disposalRecord) {
          await tx.disposalRecord.create({
            data: {
              requestId: existing.id,
              partnerId: partner.id,
              confirmedById: actor.id,
              handoverConfirmedAt: new Date(),
              actualQuantity: details?.actualQuantity ?? existing.item.quantity,
              weightKg:
                details?.weightKg !== undefined && details.weightKg !== null
                  ? details.weightKg
                  : null,
              processingMethod: details?.processingMethod?.trim() || null,
              processingNotes: details?.processingNotes?.trim() || trimmedRemarks,
              outcomeStatus: nextOutcome,
              referenceCode: details?.referenceCode?.trim() || null,
              isVerifiedData: !partner.isDemo,
            },
          });
        } else {
          await tx.disposalRecord.update({
            where: { id: existing.disposalRecord.id },
            data: {
              ...(details?.actualQuantity !== undefined
                ? { actualQuantity: details.actualQuantity }
                : {}),
              ...(details?.weightKg !== undefined ? { weightKg: details.weightKg } : {}),
              ...(details?.processingMethod !== undefined
                ? { processingMethod: details.processingMethod?.trim() || null }
                : {}),
              ...(details?.processingNotes !== undefined
                ? { processingNotes: details.processingNotes?.trim() || null }
                : {}),
              ...(details?.referenceCode !== undefined
                ? { referenceCode: details.referenceCode?.trim() || null }
                : {}),
              outcomeStatus:
                details?.outcomeStatus ??
                (input.status === RequestStatus.COMPLETED &&
                (existing.disposalRecord.outcomeStatus === DisposalOutcome.HANDED_OVER ||
                  existing.disposalRecord.outcomeStatus === DisposalOutcome.PROCESSING)
                  ? DisposalOutcome.SAFELY_DISPOSED
                  : existing.disposalRecord.outcomeStatus),
            },
          });
        }
      }

      const historyRemarks =
        trimmedRemarks ||
        (input.status === RequestStatus.REJECTED && trimmedRejectionReason
          ? `Rejected: ${trimmedRejectionReason}`
          : `Status updated to ${input.status} by partner.`);

      await tx.statusHistory.create({
        data: {
          requestId: existing.id,
          fromStatus: existing.status,
          toStatus: input.status,
          changedById: actor.id,
          actorRole: actor.role,
          remarks: historyRemarks,
        },
      });

      const notificationContent = buildLifecycleNotificationContent({
        status: input.status,
        requestNumber: existing.requestNumber,
        itemName: existing.item.itemName,
        rejectionReason: trimmedRejectionReason,
      });

      await createDeduplicatedNotification(tx, {
        userId: existing.userId,
        requestId: existing.id,
        ...notificationContent,
      });
    },
    { maxWait: 10000, timeout: 15000 },
  );

  const updated = await db.ewasteRequest.findUniqueOrThrow({
    where: { id: requestId },
    include: recyclerRequestInclude,
  });

  return hydrateRecyclerRequest(updated, storageOps);
}

export async function updateRecyclerDisposalRecord(
  requestId: string,
  actor: AuthenticatedUser,
  input: UpdateDisposalRecordInput,
  db: PrismaClient = prisma,
  storageOps: StorageOps = {},
) {
  const partner = await requireLinkedPartner(actor, db);
  assertVerifiedActivePartner(partner);

  await db.$transaction(
    async (tx) => {
      const existing = await tx.ewasteRequest.findUnique({
        where: { id: requestId },
        include: { disposalRecord: true },
      });

      if (!existing) {
        throw new AppError(404, 'REQUEST_NOT_FOUND', 'Disposal request not found.');
      }

      if (existing.partnerId !== partner.id) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'You do not have permission to update another partner’s disposal record.',
        );
      }

      if (
        existing.status !== RequestStatus.RECEIVED &&
        existing.status !== RequestStatus.PROCESSING
      ) {
        throw new AppError(
          409,
          'INVALID_STATE_TRANSITION',
          'Disposal processing notes can only be updated after handover confirmation and before completion.',
        );
      }

      if (!existing.disposalRecord) {
        await tx.disposalRecord.create({
          data: {
            requestId: existing.id,
            partnerId: partner.id,
            confirmedById: actor.id,
            handoverConfirmedAt: new Date(),
            actualQuantity: input.actualQuantity,
            weightKg: input.weightKg ?? null,
            processingMethod: input.processingMethod?.trim() || null,
            processingNotes: input.processingNotes?.trim() || null,
            outcomeStatus: input.outcomeStatus ?? defaultOutcomeForStatus(existing.status),
            referenceCode: input.referenceCode?.trim() || null,
            isVerifiedData: !partner.isDemo,
          },
        });
      } else {
        await tx.disposalRecord.update({
          where: { id: existing.disposalRecord.id },
          data: {
            actualQuantity: input.actualQuantity,
            ...(input.weightKg !== undefined ? { weightKg: input.weightKg } : {}),
            ...(input.processingMethod !== undefined
              ? { processingMethod: input.processingMethod?.trim() || null }
              : {}),
            ...(input.processingNotes !== undefined
              ? { processingNotes: input.processingNotes?.trim() || null }
              : {}),
            ...(input.outcomeStatus !== undefined ? { outcomeStatus: input.outcomeStatus } : {}),
            ...(input.referenceCode !== undefined
              ? { referenceCode: input.referenceCode?.trim() || null }
              : {}),
          },
        });
      }
    },
    { maxWait: 10000, timeout: 15000 },
  );

  const updated = await db.ewasteRequest.findUniqueOrThrow({
    where: { id: requestId },
    include: recyclerRequestInclude,
  });

  return hydrateRecyclerRequest(updated, storageOps);
}

export async function scheduleRecyclerPickup(
  requestId: string,
  actor: AuthenticatedUser,
  input: SchedulePickupInput,
  db: PrismaClient = prisma,
  storageOps: StorageOps = {},
) {
  const partner = await requireLinkedPartner(actor, db);
  assertVerifiedActivePartner(partner);

  await db.$transaction(
    async (tx) => {
      const existing = await tx.ewasteRequest.findUnique({
        where: { id: requestId },
        include: {
          pickupSchedule: true,
        },
      });

      if (!existing) {
        throw new AppError(404, 'REQUEST_NOT_FOUND', 'Disposal request not found.');
      }

      if (existing.partnerId !== partner.id) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'You do not have permission to schedule another partner’s pickup.',
        );
      }

      if (existing.collectionMode !== CollectionMode.PICKUP) {
        throw new AppError(
          422,
          'MODE_NOT_SUPPORTED',
          'Pickup schedules can only be assigned to PICKUP requests.',
        );
      }

      const isInitialSchedule = existing.status === RequestStatus.ACCEPTED;
      const isReschedule = existing.status === RequestStatus.PICKUP_SCHEDULED;

      if (!isInitialSchedule && !isReschedule) {
        throw new AppError(
          409,
          'INVALID_STATE_TRANSITION',
          `Cannot schedule pickup when request status is ${existing.status}.`,
        );
      }

      if (isInitialSchedule) {
        assertValidRequestTransition({
          fromStatus: existing.status,
          toStatus: RequestStatus.PICKUP_SCHEDULED,
          actorRole: actor.role,
          collectionMode: existing.collectionMode,
        });
      }

      const scheduledDate = new Date(`${input.scheduledDate}T00:00:00.000Z`);

      if (!existing.pickupSchedule) {
        await tx.pickupSchedule.create({
          data: {
            requestId: existing.id,
            partnerId: partner.id,
            scheduledDate,
            timeSlot: input.timeSlot.trim(),
            collectorName: input.collectorName.trim(),
            collectorPhone: input.collectorPhone.trim(),
            vehicleInfo: input.vehicleInfo?.trim() || null,
            notes: input.notes?.trim() || null,
            status: ScheduleStatus.SCHEDULED,
          },
        });
      } else {
        await tx.pickupSchedule.update({
          where: { id: existing.pickupSchedule.id },
          data: {
            scheduledDate,
            timeSlot: input.timeSlot.trim(),
            collectorName: input.collectorName.trim(),
            collectorPhone: input.collectorPhone.trim(),
            vehicleInfo: input.vehicleInfo?.trim() || null,
            notes: input.notes?.trim() || null,
            status: ScheduleStatus.RESCHEDULED,
          },
        });
      }

      if (isInitialSchedule) {
        await tx.ewasteRequest.update({
          where: { id: existing.id },
          data: { status: RequestStatus.PICKUP_SCHEDULED },
        });
      }

      await tx.statusHistory.create({
        data: {
          requestId: existing.id,
          fromStatus: existing.status,
          toStatus: RequestStatus.PICKUP_SCHEDULED,
          changedById: actor.id,
          actorRole: actor.role,
          remarks: isReschedule
            ? `Pickup rescheduled to ${input.scheduledDate} (${input.timeSlot.trim()}) by ${input.collectorName.trim()}.`
            : `Pickup scheduled for ${input.scheduledDate} (${input.timeSlot.trim()}) with collector ${input.collectorName.trim()}.`,
        },
      });

      if (isInitialSchedule) {
        const content = buildLifecycleNotificationContent({
          status: RequestStatus.PICKUP_SCHEDULED,
          requestNumber: existing.requestNumber,
          scheduledDate: input.scheduledDate,
          timeSlot: input.timeSlot.trim(),
        });
        await createDeduplicatedNotification(tx, {
          userId: existing.userId,
          requestId: existing.id,
          ...content,
        });
      } else {
        await createDeduplicatedNotification(tx, {
          userId: existing.userId,
          requestId: existing.id,
          title: `Pickup Rescheduled (${existing.requestNumber})`,
          message: `Pickup for request ${existing.requestNumber} was rescheduled to ${input.scheduledDate} (${input.timeSlot.trim()}).`,
          type: NotificationType.REQUEST_UPDATE,
        });
      }
    },
    { maxWait: 10000, timeout: 15000 },
  );

  const updated = await db.ewasteRequest.findUniqueOrThrow({
    where: { id: requestId },
    include: recyclerRequestInclude,
  });

  const hydrated = await hydrateRecyclerRequest(updated, storageOps);

  return {
    schedule: hydrated.pickupSchedule,
    request: hydrated,
  };
}

export async function listRecyclerSchedules(
  actor: AuthenticatedUser,
  query: ListRecyclerSchedulesQuery,
  db: PrismaClient = prisma,
) {
  const partner = await requireLinkedPartner(actor, db);

  const dateFilter: Prisma.DateTimeFilter<'PickupSchedule'> = {};
  if (query.from) {
    dateFilter.gte = new Date(`${query.from}T00:00:00.000Z`);
  }
  if (query.to) {
    dateFilter.lte = new Date(`${query.to}T00:00:00.000Z`);
  }

  const where: Prisma.PickupScheduleWhereInput = {
    partnerId: partner.id,
    ...(query.status ? { status: query.status } : {}),
    ...(query.from || query.to ? { scheduledDate: dateFilter } : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [schedules, total] = await Promise.all([
    db.pickupSchedule.findMany({
      where,
      include: {
        request: {
          select: {
            id: true,
            requestNumber: true,
            status: true,
            collectionMode: true,
            pickupAddress: true,
            preferredDate: true,
            item: {
              select: {
                itemName: true,
                quantity: true,
                category: {
                  select: { name: true, isBatteryCategory: true },
                },
              },
            },
            user: {
              select: {
                profile: {
                  select: {
                    fullName: true,
                    phone: true,
                    city: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: [{ scheduledDate: 'asc' }, { createdAt: 'desc' }],
      skip,
      take: query.limit,
    }),
    db.pickupSchedule.count({ where }),
  ]);

  return {
    schedules: schedules.map((s) => ({
      id: s.id,
      requestId: s.requestId,
      partnerId: s.partnerId,
      scheduledDate: s.scheduledDate,
      timeSlot: s.timeSlot,
      collectorName: s.collectorName,
      collectorPhone: s.collectorPhone,
      vehicleInfo: s.vehicleInfo,
      notes: s.notes,
      status: s.status,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
      request: {
        id: s.request.id,
        requestNumber: s.request.requestNumber,
        status: s.request.status,
        collectionMode: s.request.collectionMode,
        pickupAddress: s.request.pickupAddress,
        preferredDate: s.request.preferredDate,
        item: s.request.item,
        citizen: {
          fullName: s.request.user?.profile?.fullName ?? 'Citizen',
          phone: ACTIVE_COORDINATION_STATUSES.includes(s.request.status)
            ? (s.request.user?.profile?.phone ?? null)
            : null,
          city: s.request.user?.profile?.city ?? null,
        },
      },
    })),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}
