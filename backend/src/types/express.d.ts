import type { Partner, Profile, UserRole } from '@prisma/client';

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  isDemo: boolean;
  profile: Profile | null;
  partner: Partner | null;
}

export interface JwtClaims {
  id: string;
  email: string;
}

declare global {
  namespace Express {
    interface Request {
      authClaims?: JwtClaims;
      authUser?: AuthenticatedUser;
    }
  }
}
