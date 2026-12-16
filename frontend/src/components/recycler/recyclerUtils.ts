import { z } from 'zod';
import type { BadgeTone } from '../ui/Badge.tsx';
import type { PartnerVerificationStatus } from '../../types/partner.ts';
import type {
  CollectionMode,
  DisposalOutcome,
  RequestStatus,
  ScheduleStatus,
} from '../../types/request.ts';

export const VERIFICATION_STATUS_META: Record<
  PartnerVerificationStatus,
  { label: string; tone: BadgeTone }
> = {
  VERIFIED: { label: 'Verified Partner', tone: 'success' },
  PENDING: { label: 'Pending Verification', tone: 'warning' },
  REJECTED: { label: 'Verification Rejected', tone: 'danger' },
  SUSPENDED: { label: 'Suspended', tone: 'danger' },
};

export const SCHEDULE_STATUS_META: Record<
  ScheduleStatus,
  { label: string; tone: BadgeTone }
> = {
  SCHEDULED: { label: 'Scheduled', tone: 'forest' },
  RESCHEDULED: { label: 'Rescheduled', tone: 'info' },
  COMPLETED: { label: 'Completed', tone: 'success' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
};

export const DISPOSAL_OUTCOME_META: Record<
  DisposalOutcome,
  { label: string; tone: BadgeTone }
> = {
  HANDED_OVER: { label: 'Handed Over', tone: 'info' },
  PROCESSING: { label: 'Processing', tone: 'warning' },
  RECYCLED: { label: 'Recycled', tone: 'success' },
  REFURBISHED: { label: 'Refurbished', tone: 'forest' },
  SAFELY_DISPOSED: { label: 'Safely Disposed', tone: 'success' },
};

export const ALL_DISPOSAL_OUTCOMES: DisposalOutcome[] = [
  'HANDED_OVER',
  'PROCESSING',
  'RECYCLED',
  'REFURBISHED',
  'SAFELY_DISPOSED',
];

export type RecyclerActionKind =
  | 'START_REVIEW'
  | 'ACCEPT'
  | 'REJECT'
  | 'SCHEDULE_PICKUP'
  | 'RESCHEDULE_PICKUP'
  | 'MARK_COLLECTED'
  | 'CONFIRM_HANDOVER'
  | 'START_PROCESSING'
  | 'UPDATE_DISPOSAL_RECORD'
  | 'MARK_COMPLETED';

export function canPartnerProcessRequests(
  verificationStatus: PartnerVerificationStatus,
  isActive: boolean,
): boolean {
  return isActive && verificationStatus === 'VERIFIED';
}

export function getRecyclerAvailableActions(
  status: RequestStatus,
  collectionMode: CollectionMode,
): RecyclerActionKind[] {
  switch (status) {
    case 'SUBMITTED':
      return ['START_REVIEW', 'ACCEPT', 'REJECT'];
    case 'UNDER_REVIEW':
      return ['ACCEPT', 'REJECT'];
    case 'ACCEPTED':
      return collectionMode === 'PICKUP' ? ['SCHEDULE_PICKUP'] : ['CONFIRM_HANDOVER'];
    case 'PICKUP_SCHEDULED':
      return ['RESCHEDULE_PICKUP', 'MARK_COLLECTED'];
    case 'COLLECTED':
      return ['CONFIRM_HANDOVER'];
    case 'RECEIVED':
      return ['START_PROCESSING', 'MARK_COMPLETED', 'UPDATE_DISPOSAL_RECORD'];
    case 'PROCESSING':
      return ['MARK_COMPLETED', 'UPDATE_DISPOSAL_RECORD'];
    case 'REJECTED':
    case 'COMPLETED':
    case 'CANCELLED':
    default:
      return [];
  }
}

export function formatVerificationNotice(
  verificationStatus: PartnerVerificationStatus,
  isActive: boolean,
  remarks?: string | null,
): string | null {
  if (!isActive) {
    return 'Your partner facility is currently inactive. You can view historical records, but processing actions are disabled until an administrator reactivates your account.';
  }
  if (verificationStatus === 'VERIFIED') return null;

  const base =
    verificationStatus === 'PENDING'
      ? 'Your partner organisation is pending administrator verification. Incoming request processing and pickup scheduling remain disabled until verified.'
      : verificationStatus === 'REJECTED'
        ? 'Your partner verification was rejected. Please update your facility profile and contact an administrator.'
        : 'Your partner organisation is suspended and cannot accept or process requests.';

  return remarks?.trim() ? `${base} Admin note: ${remarks.trim()}` : base;
}

export function isTodayOrFutureDateString(dateStr: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return false;
  const parsed = new Date(`${dateStr}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  if (parsed.toISOString().slice(0, 10) !== dateStr) return false;

  const now = new Date();
  const todayUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  return parsed.getTime() >= todayUtc.getTime();
}

export const schedulePickupFormSchema = z.object({
  scheduledDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a valid YYYY-MM-DD pickup date')
    .refine(isTodayOrFutureDateString, 'Pickup date must be today or in the future'),
  timeSlot: z.string().trim().min(3, 'Enter a time window (e.g. 10:00 AM - 12:00 PM)').max(60),
  collectorName: z.string().trim().min(2, 'Enter collector or coordinator name').max(120),
  collectorPhone: z
    .string()
    .trim()
    .min(7, 'Phone number must be at least 7 characters')
    .max(20, 'Phone number must be 20 characters or less'),
  vehicleInfo: z.string().trim().max(100),
  notes: z.string().trim().max(1000),
});

export type SchedulePickupFormValues = z.infer<typeof schedulePickupFormSchema>;

export const disposalRecordFormSchema = z.object({
  actualQuantity: z.coerce
    .number()
    .int('Quantity must be a whole number')
    .min(1, 'Confirmed quantity must be at least 1')
    .max(10000),
  weightKg: z
    .string()
    .trim()
    .refine(
      (val) => val === '' || (!Number.isNaN(Number(val)) && Number(val) >= 0 && Number(val) <= 999999.99),
      'Measured weight must be 0 or greater',
    ),
  processingMethod: z.string().trim().max(150),
  processingNotes: z.string().trim().max(2000),
  outcomeStatus: z.enum([
    'HANDED_OVER',
    'PROCESSING',
    'RECYCLED',
    'REFURBISHED',
    'SAFELY_DISPOSED',
  ]),
  referenceCode: z.string().trim().max(80),
  remarks: z.string().trim().max(1000),
});

export type DisposalRecordFormValues = z.infer<typeof disposalRecordFormSchema>;

export const recyclerProfileFormSchema = z
  .object({
    organizationName: z.string().trim().min(2, 'Organization name must be at least 2 characters').max(180),
    registrationNumber: z.string().trim().max(100),
    email: z.string().trim().email('Valid contact email is required').max(255),
    phone: z.string().trim().min(7, 'Phone must be at least 7 characters').max(20),
    address: z.string().trim().min(5, 'Facility street address is required').max(255),
    city: z.string().trim().min(2, 'City is required').max(100),
    state: z.string().trim().min(2, 'State is required').max(100),
    postalCode: z.string().trim().min(4, 'Postal code is required').max(20),
    operatingHours: z.string().trim().max(150),
    serviceAreasText: z.string().trim().max(500),
    supportsPickup: z.boolean(),
    supportsDropoff: z.boolean(),
  })
  .refine((data) => data.supportsPickup || data.supportsDropoff, {
    message: 'Enable at least Pickup or Drop-off service.',
    path: ['supportsPickup'],
  });

export type RecyclerProfileFormValues = z.infer<typeof recyclerProfileFormSchema>;
