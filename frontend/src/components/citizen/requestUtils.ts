import type { BadgeTone } from '../ui/Badge.tsx';
import type { RequestStatus } from '../../types/request.ts';

export interface RequestStatusMeta {
  label: string;
  tone: BadgeTone;
}

export const REQUEST_STATUS_META: Record<RequestStatus, RequestStatusMeta> = {
  SUBMITTED: { label: 'Submitted', tone: 'info' },
  UNDER_REVIEW: { label: 'Under Review', tone: 'info' },
  ACCEPTED: { label: 'Accepted', tone: 'forest' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
  PICKUP_SCHEDULED: { label: 'Pickup Scheduled', tone: 'forest' },
  COLLECTED: { label: 'Collected', tone: 'warning' },
  RECEIVED: { label: 'Received', tone: 'warning' },
  PROCESSING: { label: 'Processing', tone: 'warning' },
  COMPLETED: { label: 'Completed', tone: 'success' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
};

export const ALL_REQUEST_STATUSES: RequestStatus[] = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'ACCEPTED',
  'PICKUP_SCHEDULED',
  'COLLECTED',
  'RECEIVED',
  'PROCESSING',
  'COMPLETED',
  'REJECTED',
  'CANCELLED',
];

export const CANCELLABLE_STATUSES: readonly RequestStatus[] = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'ACCEPTED',
  'PICKUP_SCHEDULED',
];

const IN_PROGRESS_STATUSES: readonly RequestStatus[] = [
  'UNDER_REVIEW',
  'ACCEPTED',
  'PICKUP_SCHEDULED',
  'COLLECTED',
  'RECEIVED',
  'PROCESSING',
];

export function isRequestCancellable(status: RequestStatus): boolean {
  return CANCELLABLE_STATUSES.includes(status);
}

export interface CitizenDashboardStats {
  total: number;
  submitted: number;
  inProgress: number;
  completed: number;
}

export function computeCitizenDashboardStats<T extends { status: RequestStatus }>(
  requests: readonly T[],
  totalFromPagination?: number,
): CitizenDashboardStats {
  let submitted = 0;
  let inProgress = 0;
  let completed = 0;

  for (const req of requests) {
    if (req.status === 'SUBMITTED') {
      submitted += 1;
    } else if (IN_PROGRESS_STATUSES.includes(req.status)) {
      inProgress += 1;
    } else if (req.status === 'COMPLETED') {
      completed += 1;
    }
  }

  return {
    total: totalFromPagination ?? requests.length,
    submitted,
    inProgress,
    completed,
  };
}

export function filterRequestsBySearch<
  T extends {
    requestNumber: string;
    item: { itemName: string };
    partner: { organizationName: string };
  },
>(requests: readonly T[], search: string): T[] {
  const term = search.trim().toLowerCase();
  if (!term) return [...requests];
  return requests.filter(
    (req) =>
      req.requestNumber.toLowerCase().includes(term) ||
      req.item.itemName.toLowerCase().includes(term) ||
      req.partner.organizationName.toLowerCase().includes(term),
  );
}

export function sortStatusHistoryChronological<T extends { createdAt: string }>(
  history: readonly T[],
): T[] {
  return [...history].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
}

export function formatDisplayDate(value: string | null | undefined): string {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDisplayDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
