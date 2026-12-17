import { UserRole, VerificationStatus } from '@prisma/client';
import { isSupabaseConfigured, resolveAuthRedirectUrl } from '../../config/env';
import { getSupabaseAdmin } from '../../config/supabase';
import { AppError } from '../../middleware/errorHandler';

export type AccountOnboardingState =
  | 'INVITATION_SENT'
  | 'PENDING_EMAIL_CONFIRMATION'
  | 'PENDING_ADMIN_APPROVAL'
  | 'APPROVED_ACTIVE'
  | 'REJECTED_OR_INACTIVE'
  | 'ACTIVE'
  | 'DISABLED';

export interface SupabaseAuthStatus {
  emailConfirmed: boolean;
  invitedAt: string | null;
  lastSignInAt: string | null;
}

export interface AuthInviteResult {
  id: string;
  email: string;
  emailConfirmed: boolean;
  invitedAt: string | null;
}

export interface SupabaseAdminOps {
  inviteAuthUser?: (input: {
    email: string;
    fullName: string;
    redirectTo?: string;
  }) => Promise<AuthInviteResult>;
  resendInvite?: (input: {
    email: string;
    fullName: string;
    redirectTo?: string;
  }) => Promise<AuthInviteResult>;
  findAuthUserByEmail?: (
    email: string,
  ) => Promise<(AuthInviteResult & { id: string }) | null>;
  deleteAuthUser?: (userId: string) => Promise<void>;
  getAuthStatusMap?: () => Promise<Map<string, SupabaseAuthStatus>>;
}

export function getDefaultInviteRedirectUrl(): string {
  return resolveAuthRedirectUrl('/reset-password');
}

export async function defaultFindSupabaseAuthUser(
  email: string,
): Promise<AuthInviteResult | null> {
  const client = getSupabaseAdmin();
  const normalizedTarget = email.trim().toLowerCase();
  const perPage = 100;

  for (let page = 1; page <= 50; page++) {
    const { data, error } = await client.auth.admin.listUsers({ page, perPage });
    if (error) {
      throw new AppError(
        502,
        'AUTH_LOOKUP_FAILED',
        error.message || 'Unable to query Supabase authentication directory.',
      );
    }

    const users = data?.users ?? [];
    const matched = users.find((u) => u.email?.trim().toLowerCase() === normalizedTarget);
    if (matched && matched.email) {
      return {
        id: matched.id,
        email: matched.email.trim().toLowerCase(),
        emailConfirmed: Boolean(matched.email_confirmed_at),
        invitedAt: matched.invited_at ?? null,
      };
    }

    if (users.length < perPage) {
      break;
    }
  }

  return null;
}

export async function defaultInviteSupabaseUser(input: {
  email: string;
  fullName: string;
  redirectTo?: string;
}): Promise<AuthInviteResult> {
  const client = getSupabaseAdmin();
  const normalizedEmail = input.email.trim().toLowerCase();
  const redirectTo = input.redirectTo ?? getDefaultInviteRedirectUrl();

  const { data, error } = await client.auth.admin.inviteUserByEmail(normalizedEmail, {
    redirectTo,
    data: {
      full_name: input.fullName.trim(),
    },
  });

  if (error || !data.user) {
    const msg = error?.message ?? 'Unable to send Supabase authentication invitation.';
    if (/already|registered|exists/i.test(msg)) {
      throw new AppError(409, 'EMAIL_EXISTS', msg);
    }
    throw new AppError(502, 'AUTH_INVITE_FAILED', msg);
  }

  return {
    id: data.user.id,
    email: (data.user.email ?? normalizedEmail).trim().toLowerCase(),
    emailConfirmed: Boolean(data.user.email_confirmed_at),
    invitedAt: data.user.invited_at ?? new Date().toISOString(),
  };
}

export async function defaultResendSupabaseInvite(input: {
  email: string;
  fullName: string;
  redirectTo?: string;
}): Promise<AuthInviteResult> {
  const existing = await defaultFindSupabaseAuthUser(input.email);
  if (existing?.emailConfirmed) {
    throw new AppError(
      409,
      'ALREADY_CONFIRMED',
      'This account has already confirmed its email address.',
    );
  }

  const client = getSupabaseAdmin();
  const normalizedEmail = input.email.trim().toLowerCase();
  const redirectTo = input.redirectTo ?? getDefaultInviteRedirectUrl();

  const { data, error } = await client.auth.admin.inviteUserByEmail(normalizedEmail, {
    redirectTo,
    data: {
      full_name: input.fullName.trim(),
    },
  });

  if (error || !data.user) {
    const msg = error?.message ?? 'Unable to resend invitation link.';
    if (/already.*confirmed/i.test(msg)) {
      throw new AppError(409, 'ALREADY_CONFIRMED', msg);
    }
    throw new AppError(502, 'AUTH_INVITE_FAILED', msg);
  }

  return {
    id: data.user.id,
    email: (data.user.email ?? normalizedEmail).trim().toLowerCase(),
    emailConfirmed: Boolean(data.user.email_confirmed_at),
    invitedAt: data.user.invited_at ?? new Date().toISOString(),
  };
}

export async function defaultDeleteSupabaseAuthUser(userId: string): Promise<void> {
  const client = getSupabaseAdmin();
  await client.auth.admin.deleteUser(userId).catch(() => {});
}

export async function defaultFetchSupabaseAuthStatusMap(): Promise<
  Map<string, SupabaseAuthStatus>
> {
  const statusMap = new Map<string, SupabaseAuthStatus>();
  if (!isSupabaseConfigured()) {
    return statusMap;
  }

  const client = getSupabaseAdmin();
  const perPage = 100;

  try {
    for (let page = 1; page <= 20; page++) {
      const { data, error } = await client.auth.admin.listUsers({ page, perPage });
      if (error || !data?.users) break;
      for (const u of data.users) {
        statusMap.set(u.id, {
          emailConfirmed: Boolean(u.email_confirmed_at),
          invitedAt: u.invited_at ?? null,
          lastSignInAt: u.last_sign_in_at ?? null,
        });
      }
      if (data.users.length < perPage) break;
    }
  } catch {
    // Gracefully fall back if Supabase listUsers is unreachable in partial test/dev contexts
  }

  return statusMap;
}

export function computeAccountOnboardingState(input: {
  role: UserRole;
  isActive: boolean;
  isDemo: boolean;
  verificationStatus?: VerificationStatus | null;
  authStatus?: SupabaseAuthStatus | null;
}): {
  emailConfirmed: boolean;
  invitedAt: string | null;
  lastSignInAt: string | null;
  onboardingState: AccountOnboardingState;
} {
  const emailConfirmed = input.isDemo
    ? true
    : (input.authStatus?.emailConfirmed ?? false);
  const invitedAt = input.authStatus?.invitedAt ?? null;
  const lastSignInAt = input.authStatus?.lastSignInAt ?? null;

  if (input.role === UserRole.RECYCLER) {
    if (
      !input.isActive ||
      input.verificationStatus === VerificationStatus.REJECTED ||
      input.verificationStatus === VerificationStatus.SUSPENDED
    ) {
      return { emailConfirmed, invitedAt, lastSignInAt, onboardingState: 'REJECTED_OR_INACTIVE' };
    }
    if (!emailConfirmed) {
      return {
        emailConfirmed,
        invitedAt,
        lastSignInAt,
        onboardingState: invitedAt ? 'INVITATION_SENT' : 'PENDING_EMAIL_CONFIRMATION',
      };
    }
    if (input.verificationStatus === VerificationStatus.VERIFIED) {
      return { emailConfirmed, invitedAt, lastSignInAt, onboardingState: 'APPROVED_ACTIVE' };
    }
    return { emailConfirmed, invitedAt, lastSignInAt, onboardingState: 'PENDING_ADMIN_APPROVAL' };
  }

  if (!input.isActive) {
    return { emailConfirmed, invitedAt, lastSignInAt, onboardingState: 'DISABLED' };
  }
  if (!emailConfirmed) {
    return {
      emailConfirmed,
      invitedAt,
      lastSignInAt,
      onboardingState: invitedAt ? 'INVITATION_SENT' : 'PENDING_EMAIL_CONFIRMATION',
    };
  }
  return { emailConfirmed, invitedAt, lastSignInAt, onboardingState: 'ACTIVE' };
}
