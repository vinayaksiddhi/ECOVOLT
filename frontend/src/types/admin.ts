import type { UserRole } from './auth.ts';
import type { ItemCondition } from './item.ts';
import type { PartnerVerificationStatus, PublicPartnerCategory } from './partner.ts';
import type { CollectionMode, DisposalOutcome, RequestStatus } from './request.ts';

export interface AdminUserRow {
  id: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  isDemo: boolean;
  createdAt: string;
  profile: {
    fullName: string;
    phone: string | null;
    city: string | null;
    state: string | null;
  } | null;
  partner: {
    id: string;
    organizationName: string;
    verificationStatus: PartnerVerificationStatus;
  } | null;
  _count?: {
    ewasteItems: number;
    ewasteRequests: number;
  };
}

export interface PaginatedAdminUsersResponse {
  users: AdminUserRow[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface AdminPartnerRow {
  id: string;
  userId: string;
  organizationName: string;
  registrationNumber: string | null;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  latitude: number | null;
  longitude: number | null;
  serviceAreas: string[];
  supportsPickup: boolean;
  supportsDropoff: boolean;
  operatingHours: string | null;
  verificationStatus: PartnerVerificationStatus;
  verificationRemarks: string | null;
  verifiedAt: string | null;
  isDemo: boolean;
  isActive: boolean;
  owner: {
    id: string;
    email: string;
    isActive: boolean;
    fullName: string;
  };
  verifiedBy: {
    id: string;
    email: string;
    fullName: string;
  } | null;
  categories: PublicPartnerCategory[];
  stats: {
    requestCount: number;
    disposalRecordCount: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedAdminPartnersResponse {
  partners: AdminPartnerRow[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ProvisionRecyclerPayload {
  email: string;
  temporaryPassword: string;
  fullName: string;
  organizationName: string;
  registrationNumber?: string | null;
  phone: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  latitude?: number | null;
  longitude?: number | null;
  serviceAreas: string[];
  supportsPickup: boolean;
  supportsDropoff: boolean;
  operatingHours?: string | null;
  categoryIds: string[];
  initialVerificationStatus: 'PENDING' | 'VERIFIED';
  verificationRemarks?: string | null;
}

export interface VerifyPartnerPayload {
  verificationStatus: PartnerVerificationStatus;
  verificationRemarks?: string | null;
}

export interface AdminCategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string;
  isBatteryCategory: boolean;
  handlingInstructions: string;
  preparationSteps: string;
  disposalRoute: string;
  specialPrecautions: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  _count?: {
    items: number;
    partnerCategories: number;
  };
}

export interface CreateAdminCategoryPayload {
  name: string;
  slug: string;
  description: string;
  isBatteryCategory: boolean;
  handlingInstructions: string;
  preparationSteps: string;
  disposalRoute: string;
  specialPrecautions: string;
  isActive: boolean;
  sortOrder: number;
}

export type UpdateAdminCategoryPayload = Partial<CreateAdminCategoryPayload>;

export interface AdminRequestRow {
  id: string;
  requestNumber: string;
  collectionMode: CollectionMode;
  preferredDate: string;
  status: RequestStatus;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    email: string;
    profile: {
      fullName: string;
      city: string | null;
    } | null;
  };
  item: {
    id: string;
    itemName: string;
    quantity: number;
    condition: ItemCondition;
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
    city: string;
    verificationStatus: PartnerVerificationStatus;
    isDemo: boolean;
  };
  disposalRecord: {
    id: string;
    outcomeStatus: DisposalOutcome;
    actualQuantity: number;
    weightKg: string | number | null;
    isVerifiedData: boolean;
    handoverConfirmedAt: string;
  } | null;
}

export interface PaginatedAdminRequestsResponse {
  requests: AdminRequestRow[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface AdminDisposalRecordRow {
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
  request: {
    id: string;
    requestNumber: string;
    status: RequestStatus;
    collectionMode: CollectionMode;
    item: {
      itemName: string;
      quantity: number;
      category: {
        id: string;
        name: string;
        isBatteryCategory: boolean;
      };
    };
  };
  partner: {
    id: string;
    organizationName: string;
    city: string;
    verificationStatus: PartnerVerificationStatus;
    isDemo: boolean;
  };
  confirmedBy: {
    id: string;
    email: string;
    profile: { fullName: string } | null;
  };
}

export interface PaginatedAdminDisposalRecordsResponse {
  disposalRecords: AdminDisposalRecordRow[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface AdminAnalyticsResponse {
  summary: {
    totalUsers: number;
    activeUsers: number;
    citizenCount: number;
    recyclerCount: number;
    adminCount: number;
    totalRequests: number;
    pendingRequests: number;
    activeRequests: number;
    completedHandovers: number;
    rejectedRequests: number;
    cancelledRequests: number;
    verifiedPartners: number;
    pendingPartners: number;
    demoPartners: number;
    verifiedDisposalRecords: number;
  };
  requestsByCategory: Array<{
    categoryId: string;
    categoryName: string;
    isBatteryCategory: boolean;
    count: number;
  }>;
  requestsByStatus: Array<{
    status: RequestStatus;
    count: number;
  }>;
  monthlyTrends: Array<{
    month: string;
    totalRequests: number;
    completedRequests: number;
  }>;
  partnerActivity: Array<{
    partnerId: string;
    organizationName: string;
    city: string;
    verificationStatus: PartnerVerificationStatus;
    isDemo: boolean;
    totalRequests: number;
    activeRequests: number;
    completedRequests: number;
  }>;
  methodologyNote: string;
}

export interface AdminSystemStatusResponse {
  system: {
    environment: string;
    databaseStatus: 'connected' | 'not_configured' | 'disconnected';
    supabaseConfigured: boolean;
    timestamp: string;
    counts: {
      users: number;
      categories: number;
      activeCategories: number;
      partners: number;
      requests: number;
      disposalRecords: number;
    };
  };
}
