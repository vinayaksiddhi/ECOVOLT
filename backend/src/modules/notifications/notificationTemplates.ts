import { NotificationType, RequestStatus, type Prisma } from '@prisma/client';

export interface LifecycleNotificationEvent {
  status: RequestStatus;
  requestNumber: string;
  itemName?: string;
  collectionMode?: string;
  rejectionReason?: string | null;
  cancellationReason?: string | null;
  scheduledDate?: string | null;
  timeSlot?: string | null;
}

export interface NotificationContent {
  title: string;
  message: string;
  type: NotificationType;
}

export function buildLifecycleNotificationContent(
  event: LifecycleNotificationEvent,
): NotificationContent {
  const num = event.requestNumber;

  switch (event.status) {
    case RequestStatus.SUBMITTED:
      return {
        title: `New Disposal Request (${num})`,
        message: `A citizen submitted a ${(event.collectionMode ?? 'disposal').toLowerCase()} request for "${event.itemName ?? 'e-waste item'}".`,
        type: NotificationType.REQUEST_UPDATE,
      };
    case RequestStatus.UNDER_REVIEW:
      return {
        title: `Request Under Review (${num})`,
        message: `Your disposal request ${num} is currently under review by the assigned recycler.`,
        type: NotificationType.REQUEST_UPDATE,
      };
    case RequestStatus.ACCEPTED:
      return {
        title: `Request Accepted (${num})`,
        message: `Your disposal request ${num} has been accepted by the recycler.`,
        type: NotificationType.REQUEST_UPDATE,
      };
    case RequestStatus.REJECTED: {
      const reason = event.rejectionReason?.trim();
      return {
        title: `Request Rejected (${num})`,
        message: reason
          ? `Your disposal request ${num} was rejected. Reason: ${reason}`
          : `Your disposal request ${num} was rejected by the recycler.`,
        type: NotificationType.REQUEST_UPDATE,
      };
    }
    case RequestStatus.PICKUP_SCHEDULED: {
      const slot =
        event.scheduledDate && event.timeSlot
          ? ` for ${event.scheduledDate} (${event.timeSlot})`
          : '';
      return {
        title: `Pickup Scheduled (${num})`,
        message: `Pickup for request ${num} has been scheduled${slot}.`,
        type: NotificationType.REQUEST_UPDATE,
      };
    }
    case RequestStatus.COLLECTED:
      return {
        title: `Item Collected (${num})`,
        message: `The e-waste item for request ${num} has been collected and is in transit to the facility.`,
        type: NotificationType.REQUEST_UPDATE,
      };
    case RequestStatus.RECEIVED:
      return {
        title: `Handover Confirmed (${num})`,
        message: `Physical handover of your item for request ${num} has been confirmed at the recycler facility.`,
        type: NotificationType.REQUEST_UPDATE,
      };
    case RequestStatus.PROCESSING:
      return {
        title: `Processing Started (${num})`,
        message: `The recycler has begun processing your item for request ${num}.`,
        type: NotificationType.REQUEST_UPDATE,
      };
    case RequestStatus.COMPLETED:
      return {
        title: `Disposal Completed (${num})`,
        message: `Your disposal request ${num} has been marked completed with a verified disposal record.`,
        type: NotificationType.REQUEST_UPDATE,
      };
    case RequestStatus.CANCELLED: {
      const reason = event.cancellationReason?.trim();
      return {
        title: `Request Cancelled (${num})`,
        message: reason
          ? `Disposal request ${num} was cancelled. Reason: ${reason}`
          : `Disposal request ${num} was cancelled.`,
        type: NotificationType.REQUEST_UPDATE,
      };
    }
  }
}

export async function createDeduplicatedNotification(
  tx: Pick<Prisma.TransactionClient, 'notification'>,
  params: {
    userId: string;
    requestId?: string | null;
    title: string;
    message: string;
    type?: NotificationType;
  },
) {
  const existing = await tx.notification.findFirst({
    where: {
      userId: params.userId,
      requestId: params.requestId ?? null,
      title: params.title,
      message: params.message,
    },
    select: { id: true },
  });

  if (existing) {
    return null;
  }

  return tx.notification.create({
    data: {
      userId: params.userId,
      requestId: params.requestId ?? null,
      title: params.title,
      message: params.message,
      type: params.type ?? NotificationType.REQUEST_UPDATE,
    },
  });
}
