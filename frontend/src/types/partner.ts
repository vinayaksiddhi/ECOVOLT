export interface PublicPartnerCategory {
  id: string;
  name: string;
  slug: string;
  isBatteryCategory: boolean;
}

export interface PublicPartner {
  id: string;
  organizationName: string;
  registrationNumber: string | null;
  email: string | null;
  phone: string | null;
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
  verificationStatus: 'VERIFIED' | 'PENDING';
  isVerified: boolean;
  isEligibleForCollection: boolean;
  isDemo: boolean;
  categories: PublicPartnerCategory[];
}

export interface PaginatedPartnersResponse {
  partners: PublicPartner[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface PartnerListFilters {
  page?: number;
  limit?: number;
  search?: string;
  city?: string;
  categoryId?: string;
  pickup?: boolean;
  dropoff?: boolean;
  verifiedOnly?: boolean;
  includeDemo?: boolean;
}

export type PartnerVerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED';

export interface RecyclerPartnerProfile {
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
  isVerified: boolean;
  categories: PublicPartnerCategory[];
  createdAt: string;
  updatedAt: string;
}

export interface UpdateRecyclerProfilePayload {
  organizationName: string;
  registrationNumber?: string | null;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  latitude?: number | null;
  longitude?: number | null;
  serviceAreas?: string[];
  supportsPickup: boolean;
  supportsDropoff: boolean;
  operatingHours?: string | null;
  categoryIds?: string[];
}
