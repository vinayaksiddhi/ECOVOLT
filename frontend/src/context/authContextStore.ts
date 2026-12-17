import { createContext } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { AppUser } from '../types/auth';

export interface SignUpInput {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  city?: string;
  state?: string;
}

export interface SignUpResult {
  requiresEmailConfirmation: boolean;
  user: AppUser | null;
}

export interface AuthContextValue {
  session: Session | null;
  accessToken: string | null;
  user: AppUser | null;
  isLoading: boolean;
  isSupabaseReady: boolean;
  authError: string | null;
  signIn: (email: string, password: string) => Promise<AppUser>;
  signUpCitizen: (input: SignUpInput) => Promise<SignUpResult>;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  resendConfirmationEmail: (email: string) => Promise<void>;
  refreshUser: () => Promise<AppUser | null>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);
