export type UserRole = 'CITIZEN' | 'RECYCLER' | 'ADMIN';

export type VerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED';

export interface UserProfile {
  id: string;
  userId: string;
  fullName: string;
  phone: string | null;
  addressLine: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  latitude: number | null;
  longitude: number | null;
}

export interface PartnerSummary {
  id: string;
  organizationName: string;
  verificationStatus: VerificationStatus;
  supportsPickup: boolean;
  supportsDropoff: boolean;
  isDemo: boolean;
}

export interface AppUser {
  id: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  isDemo: boolean;
  profile: UserProfile | null;
  partner: PartnerSummary | null;
}

export function getPortalPathForRole(role: UserRole): string {
  switch (role) {
    case 'ADMIN':
      return '/admin';
    case 'RECYCLER':
      return '/recycler';
    case 'CITIZEN':
    default:
      return '/dashboard';
  }
}
