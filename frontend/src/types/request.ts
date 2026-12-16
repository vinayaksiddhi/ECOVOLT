import type { ItemCondition } from './item';

export type CollectionMode = 'PICKUP' | 'DROPOFF';

export type RequestStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'PICKUP_SCHEDULED'
  | 'COLLECTED'
  | 'RECEIVED'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'CANCELLED';

export type ScheduleStatus = 'SCHEDULED' | 'RESCHEDULED' | 'COMPLETED' | 'CANCELLED';

export type DisposalOutcome =
  | 'HANDED_OVER'
  | 'PROCESSING'
  | 'RECYCLED'
  | 'REFURBISHED'
  | 'SAFELY_DISPOSED';

export interface StatusHistoryEntry {
  id: string;
  fromStatus: RequestStatus | null;
  toStatus: RequestStatus;
  changedById: string;
  actorRole: 'CITIZEN' | 'RECYCLER' | 'ADMIN';
  actorName: string;
  remarks: string | null;
  createdAt: string;
}

export interface PickupScheduleDto {
  id: string;
  requestId: string;
  partnerId: string;
  scheduledDate: string;
  timeSlot: string;
  collectorName: string;
  collectorPhone: string;
  vehicleInfo: string | null;
  notes: string | null;
  status: ScheduleStatus;
  createdAt: string;
  updatedAt: string;
}

export interface DisposalRecordDto {
  id: string;
  requestId: string;
  partnerId: string;
  confirmedById: string;
  handoverConfirmedAt: string;
  actualQuantity: number;
  weightKg: string | number | null;
  processingMethod: string | null;
  processingNotes: string | null;
  outcomeStatus: DisposalOutcome;
  referenceCode: string | null;
  isVerifiedData: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DisposalRequest {
  id: string;
  requestNumber: string;
  userId: string;
  itemId: string;
  partnerId: string;
  collectionMode: CollectionMode;
  preferredDate: string;
  pickupAddress: string | null;
  latitude: number | null;
  longitude: number | null;
  userNotes: string | null;
  status: RequestStatus;
  rejectionReason: string | null;
  cancellationReason: string | null;
  createdAt: string;
  updatedAt: string;
  item: {
    id: string;
    itemName: string;
    quantity: number;
    description: string;
    condition: ItemCondition;
    imagePath: string | null;
    imageUrl: string | null;
    approxAddress: string;
    latitude: number | null;
    longitude: number | null;
    category: {
      id: string;
      name: string;
      slug: string;
      isBatteryCategory: boolean;
    };
  };
  partner: {
    id: string;
    organizationName: string;
    address: string;
    city: string;
    state: string;
    postalCode: string;
    phone: string;
    email: string;
    supportsPickup: boolean;
    supportsDropoff: boolean;
    verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED';
    isDemo: boolean;
  };
  pickupSchedule: PickupScheduleDto | null;
  disposalRecord: DisposalRecordDto | null;
  statusHistory: StatusHistoryEntry[];
}

export interface CreateRequestPayload {
  itemId: string;
  partnerId: string;
  collectionMode: CollectionMode;
  preferredDate: string;
  pickupAddress?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  userNotes?: string | null;
}

export interface PaginatedRequestsResponse {
  requests: DisposalRequest[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface RecyclerCitizenSummary {
  fullName: string;
  city: string | null;
  phone: string | null;
}

export interface RecyclerDisposalRequest extends DisposalRequest {
  citizen: RecyclerCitizenSummary;
}

export interface RecyclerRequestsSummary {
  total: number;
  incoming: number;
  accepted: number;
  pickupScheduled: number;
  inCollectionOrFacility: number;
  completed: number;
  rejected: number;
  cancelled: number;
}

export interface PaginatedRecyclerRequestsResponse {
  requests: RecyclerDisposalRequest[];
  summary: RecyclerRequestsSummary;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface DisposalDetailsPayload {
  actualQuantity?: number;
  weightKg?: number | null;
  processingMethod?: string | null;
  processingNotes?: string | null;
  outcomeStatus?: DisposalOutcome;
  referenceCode?: string | null;
}

export interface UpdateRecyclerStatusPayload {
  status:
    | 'UNDER_REVIEW'
    | 'ACCEPTED'
    | 'REJECTED'
    | 'COLLECTED'
    | 'RECEIVED'
    | 'PROCESSING'
    | 'COMPLETED';
  remarks?: string | null;
  rejectionReason?: string | null;
  disposalDetails?: DisposalDetailsPayload;
}

export interface UpdateDisposalRecordPayload extends DisposalDetailsPayload {
  actualQuantity: number;
}

export interface SchedulePickupPayload {
  scheduledDate: string;
  timeSlot: string;
  collectorName: string;
  collectorPhone: string;
  vehicleInfo?: string | null;
  notes?: string | null;
}

export interface RecyclerScheduleEntry extends PickupScheduleDto {
  request: {
    id: string;
    requestNumber: string;
    status: RequestStatus;
    collectionMode: CollectionMode;
    pickupAddress: string | null;
    preferredDate: string;
    item: {
      itemName: string;
      quantity: number;
      category: {
        name: string;
        isBatteryCategory: boolean;
      };
    };
    citizen: RecyclerCitizenSummary;
  };
}

export interface PaginatedRecyclerSchedulesResponse {
  schedules: RecyclerScheduleEntry[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
