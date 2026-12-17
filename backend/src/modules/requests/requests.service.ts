import {
  CollectionMode,
  Prisma,
  RequestStatus,
  ScheduleStatus,
  UserRole,
  VerificationStatus,
  type PrismaClient,
} from '@prisma/client';
import { prisma } from '../../config/prisma';
import {
  ACTIVE_REQUEST_STATUSES,
  assertValidRequestTransition,
  generateRequestNumber,
} from '../../domain/requestLifecycle';
import { AppError } from '../../middleware/errorHandler';
import type { AuthenticatedUser } from '../../types/express';
import {
  buildLifecycleNotificationContent,
  createDeduplicatedNotification,
} from '../notifications/notificationTemplates';
import { signStoredImagePath, type StorageOps } from '../uploads/uploads.service';
import type {
  CancelRequestInput,
  CreateRequestInput,
  ListMyRequestsQuery,
} from './requests.validation';

const requestInclude = {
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
      userId: true,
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

type SelectedRequest = Prisma.EwasteRequestGetPayload<{ include: typeof requestInclude }>;

async function hydrateRequest(req: SelectedRequest, storageOps: StorageOps = {}) {
  const signedImageUrl = await signStoredImagePath(req.item.imagePath, storageOps);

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
    item: {
      ...req.item,
      imageUrl: signedImageUrl,
    },
    partner: {
      id: req.partner.id,
      organizationName: req.partner.organizationName,
      address: req.partner.address,
      city: req.partner.city,
      state: req.partner.state,
      postalCode: req.partner.postalCode,
      phone: req.partner.phone,
      email: req.partner.email,
      supportsPickup: req.partner.supportsPickup,
      supportsDropoff: req.partner.supportsDropoff,
      verificationStatus: req.partner.verificationStatus,
      isDemo: req.partner.isDemo,
    },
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

export async function createDisposalRequest(
  actor: AuthenticatedUser,
  input: CreateRequestInput,
  db: PrismaClient = prisma,
  storageOps: StorageOps = {},
) {
  const [item, partner] = await Promise.all([
    db.ewasteItem.findUnique({
      where: { id: input.itemId },
      select: { id: true, userId: true, categoryId: true, itemName: true },
    }),
    db.partner.findUnique({
      where: { id: input.partnerId },
      select: {
        id: true,
        userId: true,
        isActive: true,
        verificationStatus: true,
        supportsPickup: true,
        supportsDropoff: true,
      },
    }),
  ]);

  if (!item) {
    throw new AppError(404, 'ITEM_NOT_FOUND', 'E-waste item not found.');
  }

  if (item.userId !== actor.id) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'You can only submit disposal requests for your own registered items.',
    );
  }

  if (!partner) {
    throw new AppError(404, 'PARTNER_NOT_FOUND', 'Selected recycler partner was not found.');
  }

  if (!partner.isActive || partner.verificationStatus !== VerificationStatus.VERIFIED) {
    throw new AppError(
      422,
      'PARTNER_NOT_VERIFIED',
      'Disposal requests can only be submitted to active verified partners.',
    );
  }

  if (input.collectionMode === CollectionMode.PICKUP && !partner.supportsPickup) {
    throw new AppError(
      422,
      'MODE_NOT_SUPPORTED',
      'Selected partner does not support doorstep pickup.',
    );
  }

  if (input.collectionMode === CollectionMode.DROPOFF && !partner.supportsDropoff) {
    throw new AppError(
      422,
      'MODE_NOT_SUPPORTED',
      'Selected partner does not support facility drop-off.',
    );
  }

  const acceptedCategory = await db.partner.findFirst({
    where: {
      id: partner.id,
      partnerCategories: { some: { categoryId: item.categoryId } },
    },
    select: { id: true },
  });

  if (!acceptedCategory) {
    throw new AppError(
      422,
      'CATEGORY_NOT_ACCEPTED',
      'Selected partner does not accept this e-waste category.',
    );
  }

  const createdId = await db.$transaction(
    async (tx) => {
      const existingActive = await tx.ewasteRequest.findFirst({
        where: {
          itemId: input.itemId,
          status: { in: [...ACTIVE_REQUEST_STATUSES] },
        },
        select: { id: true, requestNumber: true },
      });

      if (existingActive) {
        throw new AppError(
          409,
          'ACTIVE_REQUEST_EXISTS',
          `Item already has an active disposal request (${existingActive.requestNumber}).`,
        );
      }

      const requestNumber = generateRequestNumber();
      const preferredDate = new Date(`${input.preferredDate}T00:00:00.000Z`);

      const request = await tx.ewasteRequest.create({
        data: {
          requestNumber,
          userId: actor.id,
          itemId: item.id,
          partnerId: partner.id,
          collectionMode: input.collectionMode,
          preferredDate,
          pickupAddress: input.pickupAddress?.trim() || null,
          latitude: input.latitude ?? null,
          longitude: input.longitude ?? null,
          userNotes: input.userNotes?.trim() || null,
          status: RequestStatus.SUBMITTED,
        },
        select: { id: true },
      });

      await tx.statusHistory.create({
        data: {
          requestId: request.id,
          fromStatus: null,
          toStatus: RequestStatus.SUBMITTED,
          changedById: actor.id,
          actorRole: actor.role,
          remarks: 'Disposal request submitted by citizen.',
        },
      });

      const submittedNotification = buildLifecycleNotificationContent({
        status: RequestStatus.SUBMITTED,
        requestNumber,
        itemName: item.itemName,
        collectionMode: input.collectionMode,
      });

      await createDeduplicatedNotification(tx, {
        userId: partner.userId,
        requestId: request.id,
        ...submittedNotification,
      });

      return request.id;
    },
    { maxWait: 10000, timeout: 15000 },
  );

  const hydrated = await db.ewasteRequest.findUniqueOrThrow({
    where: { id: createdId },
    include: requestInclude,
  });

  return hydrateRequest(hydrated, storageOps);
}

export async function listCitizenRequests(
  userId: string,
  query: ListMyRequestsQuery,
  db: PrismaClient = prisma,
  storageOps: StorageOps = {},
) {
  const where: Prisma.EwasteRequestWhereInput = {
    userId,
    ...(query.status ? { status: query.status } : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [rows, total] = await Promise.all([
    db.ewasteRequest.findMany({
      where,
      include: requestInclude,
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.limit,
    }),
    db.ewasteRequest.count({ where }),
  ]);

  const requests = await Promise.all(rows.map((row) => hydrateRequest(row, storageOps)));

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

export async function getRequestById(
  requestId: string,
  actor: AuthenticatedUser,
  db: PrismaClient = prisma,
  storageOps: StorageOps = {},
) {
  const request = await db.ewasteRequest.findUnique({
    where: { id: requestId },
    include: requestInclude,
  });

  if (!request) {
    throw new AppError(404, 'REQUEST_NOT_FOUND', 'Disposal request not found.');
  }

  if (actor.role === UserRole.CITIZEN && request.userId !== actor.id) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have permission to view this request.');
  }

  if (
    actor.role === UserRole.RECYCLER &&
    (!actor.partner || request.partnerId !== actor.partner.id)
  ) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'You do not have permission to access another partner’s request.',
    );
  }

  return hydrateRequest(request, storageOps);
}

export async function cancelDisposalRequest(
  requestId: string,
  actor: AuthenticatedUser,
  input: CancelRequestInput,
  db: PrismaClient = prisma,
  storageOps: StorageOps = {},
) {
  await db.$transaction(
    async (tx) => {
      const existing = await tx.ewasteRequest.findUnique({
        where: { id: requestId },
        include: {
          partner: { select: { userId: true } },
          pickupSchedule: { select: { id: true } },
        },
      });

      if (!existing) {
        throw new AppError(404, 'REQUEST_NOT_FOUND', 'Disposal request not found.');
      }

      if (actor.role === UserRole.CITIZEN && existing.userId !== actor.id) {
        throw new AppError(403, 'FORBIDDEN', 'You can only cancel your own disposal requests.');
      }

      assertValidRequestTransition({
        fromStatus: existing.status,
        toStatus: RequestStatus.CANCELLED,
        actorRole: actor.role,
        collectionMode: existing.collectionMode,
      });

      const reasonText =
        input.reason?.trim() ||
        (actor.role === UserRole.ADMIN ? 'Cancelled by administrator.' : 'Cancelled by citizen.');

      await tx.ewasteRequest.update({
        where: { id: requestId },
        data: {
          status: RequestStatus.CANCELLED,
          cancellationReason: reasonText,
        },
      });

      if (existing.pickupSchedule) {
        await tx.pickupSchedule.update({
          where: { id: existing.pickupSchedule.id },
          data: { status: ScheduleStatus.CANCELLED },
        });
      }

      await tx.statusHistory.create({
        data: {
          requestId: existing.id,
          fromStatus: existing.status,
          toStatus: RequestStatus.CANCELLED,
          changedById: actor.id,
          actorRole: actor.role,
          remarks: reasonText,
        },
      });

      const cancelNotification = buildLifecycleNotificationContent({
        status: RequestStatus.CANCELLED,
        requestNumber: existing.requestNumber,
        cancellationReason: reasonText,
      });

      const recipientIds = new Set<string>([existing.partner.userId]);
      if (actor.role === UserRole.ADMIN && existing.userId !== actor.id) {
        recipientIds.add(existing.userId);
      }

      for (const recipientId of recipientIds) {
        await createDeduplicatedNotification(tx, {
          userId: recipientId,
          requestId: existing.id,
          ...cancelNotification,
        });
      }
    },
    { maxWait: 10000, timeout: 15000 },
  );

  const updated = await db.ewasteRequest.findUniqueOrThrow({
    where: { id: requestId },
    include: requestInclude,
  });

  return hydrateRequest(updated, storageOps);
}
