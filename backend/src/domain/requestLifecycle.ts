import crypto from 'node:crypto';
import { CollectionMode, RequestStatus, UserRole } from '@prisma/client';
import { AppError } from '../middleware/errorHandler';

export const TERMINAL_REQUEST_STATUSES: readonly RequestStatus[] = [
  RequestStatus.REJECTED,
  RequestStatus.COMPLETED,
  RequestStatus.CANCELLED,
];

export const ACTIVE_REQUEST_STATUSES: readonly RequestStatus[] = [
  RequestStatus.SUBMITTED,
  RequestStatus.UNDER_REVIEW,
  RequestStatus.ACCEPTED,
  RequestStatus.PICKUP_SCHEDULED,
  RequestStatus.COLLECTED,
  RequestStatus.RECEIVED,
  RequestStatus.PROCESSING,
];

export const CANCELLABLE_REQUEST_STATUSES: readonly RequestStatus[] = [
  RequestStatus.SUBMITTED,
  RequestStatus.UNDER_REVIEW,
  RequestStatus.ACCEPTED,
  RequestStatus.PICKUP_SCHEDULED,
];

interface TransitionRule {
  toStatus: RequestStatus;
  allowedActors: readonly UserRole[];
  requiresCollectionMode?: CollectionMode;
  requiresRejectionReason?: boolean;
}

const TRANSITION_MAP: Record<RequestStatus, readonly TransitionRule[]> = {
  [RequestStatus.SUBMITTED]: [
    { toStatus: RequestStatus.UNDER_REVIEW, allowedActors: [UserRole.RECYCLER] },
    { toStatus: RequestStatus.ACCEPTED, allowedActors: [UserRole.RECYCLER] },
    {
      toStatus: RequestStatus.REJECTED,
      allowedActors: [UserRole.RECYCLER],
      requiresRejectionReason: true,
    },
    { toStatus: RequestStatus.CANCELLED, allowedActors: [UserRole.CITIZEN, UserRole.ADMIN] },
  ],
  [RequestStatus.UNDER_REVIEW]: [
    { toStatus: RequestStatus.ACCEPTED, allowedActors: [UserRole.RECYCLER] },
    {
      toStatus: RequestStatus.REJECTED,
      allowedActors: [UserRole.RECYCLER],
      requiresRejectionReason: true,
    },
    { toStatus: RequestStatus.CANCELLED, allowedActors: [UserRole.CITIZEN, UserRole.ADMIN] },
  ],
  [RequestStatus.ACCEPTED]: [
    {
      toStatus: RequestStatus.PICKUP_SCHEDULED,
      allowedActors: [UserRole.RECYCLER],
      requiresCollectionMode: CollectionMode.PICKUP,
    },
    {
      toStatus: RequestStatus.RECEIVED,
      allowedActors: [UserRole.RECYCLER],
      requiresCollectionMode: CollectionMode.DROPOFF,
    },
    { toStatus: RequestStatus.CANCELLED, allowedActors: [UserRole.CITIZEN, UserRole.ADMIN] },
  ],
  [RequestStatus.PICKUP_SCHEDULED]: [
    {
      toStatus: RequestStatus.COLLECTED,
      allowedActors: [UserRole.RECYCLER],
      requiresCollectionMode: CollectionMode.PICKUP,
    },
    { toStatus: RequestStatus.CANCELLED, allowedActors: [UserRole.CITIZEN, UserRole.ADMIN] },
  ],
  [RequestStatus.COLLECTED]: [
    { toStatus: RequestStatus.RECEIVED, allowedActors: [UserRole.RECYCLER] },
  ],
  [RequestStatus.RECEIVED]: [
    { toStatus: RequestStatus.PROCESSING, allowedActors: [UserRole.RECYCLER] },
    { toStatus: RequestStatus.COMPLETED, allowedActors: [UserRole.RECYCLER] },
  ],
  [RequestStatus.PROCESSING]: [
    { toStatus: RequestStatus.COMPLETED, allowedActors: [UserRole.RECYCLER] },
  ],
  [RequestStatus.REJECTED]: [],
  [RequestStatus.COMPLETED]: [],
  [RequestStatus.CANCELLED]: [],
};

export interface TransitionCheckInput {
  fromStatus: RequestStatus;
  toStatus: RequestStatus;
  actorRole: UserRole;
  collectionMode: CollectionMode;
  rejectionReason?: string | null;
}

export function assertValidRequestTransition(input: TransitionCheckInput): void {
  const { fromStatus, toStatus, actorRole, collectionMode, rejectionReason } = input;

  if (fromStatus === toStatus) {
    throw new AppError(
      409,
      'INVALID_STATE_TRANSITION',
      `Request is already in ${fromStatus} status.`,
    );
  }

  const allowedRules = TRANSITION_MAP[fromStatus] ?? [];
  const matchingRule = allowedRules.find((rule) => rule.toStatus === toStatus);

  if (!matchingRule) {
    throw new AppError(
      409,
      'INVALID_STATE_TRANSITION',
      `Transition from ${fromStatus} to ${toStatus} is not permitted.`,
    );
  }

  if (!matchingRule.allowedActors.includes(actorRole)) {
    throw new AppError(
      403,
      'FORBIDDEN',
      `Role ${actorRole} cannot transition request from ${fromStatus} to ${toStatus}.`,
    );
  }

  if (
    matchingRule.requiresCollectionMode &&
    matchingRule.requiresCollectionMode !== collectionMode
  ) {
    throw new AppError(
      409,
      'INVALID_STATE_TRANSITION',
      `Transition from ${fromStatus} to ${toStatus} is only allowed for ${matchingRule.requiresCollectionMode} requests.`,
    );
  }

  if (matchingRule.requiresRejectionReason && (!rejectionReason || !rejectionReason.trim())) {
    throw new AppError(
      400,
      'REJECTION_REASON_REQUIRED',
      'A rejection reason is required when rejecting a disposal request.',
    );
  }
}

export function getAllowedNextStatuses(
  fromStatus: RequestStatus,
  actorRole: UserRole,
  collectionMode: CollectionMode,
): RequestStatus[] {
  const rules = TRANSITION_MAP[fromStatus] ?? [];
  return rules
    .filter(
      (rule) =>
        rule.allowedActors.includes(actorRole) &&
        (!rule.requiresCollectionMode || rule.requiresCollectionMode === collectionMode),
    )
    .map((rule) => rule.toStatus);
}

export function generateRequestNumber(now: Date = new Date()): string {
  const year = now.getUTCFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `ECY-${year}-${suffix}`;
}
