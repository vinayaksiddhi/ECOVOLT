export const RESEND_COOLDOWN_SECONDS = 60;

export type VerificationErrorKind =
  | 'expired'
  | 'invalid'
  | 'already_confirmed'
  | 'rate_limited'
  | 'unconfirmed'
  | 'generic';

export interface ParsedVerificationCallback {
  flowType: string | null;
  code: string | null;
  email: string | null;
  errorCode: string | null;
  errorDescription: string | null;
  hasTokenHashOrAccessToken: boolean;
}

export interface ClassifiedVerificationError {
  kind: VerificationErrorKind;
  userMessage: string;
}

export function parseAuthVerificationCallback(
  search: string,
  hash: string,
): ParsedVerificationCallback {
  const searchParams = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const hashParams = new URLSearchParams(hash.replace(/^#/, ''));

  const flowType = hashParams.get('type') ?? searchParams.get('type');
  const code = searchParams.get('code');
  const email = searchParams.get('email') ?? hashParams.get('email');
  const errorCode = hashParams.get('error_code') ?? searchParams.get('error_code') ?? hashParams.get('error') ?? searchParams.get('error');
  const rawDescription =
    hashParams.get('error_description') ?? searchParams.get('error_description');
  const errorDescription = rawDescription ? rawDescription.replace(/\+/g, ' ').trim() : null;
  const hasTokenHashOrAccessToken = Boolean(
    hashParams.get('access_token') || searchParams.get('token_hash') || code,
  );

  return {
    flowType,
    code,
    email: email ? email.trim() : null,
    errorCode,
    errorDescription,
    hasTokenHashOrAccessToken,
  };
}

export function classifyVerificationError(
  message: string | null | undefined,
  errorCode?: string | null,
): ClassifiedVerificationError {
  const msg = (message ?? '').trim();
  const code = (errorCode ?? '').trim().toLowerCase();
  const lower = msg.toLowerCase();

  if (
    code === 'otp_expired' ||
    /expired|link is no longer valid|token has expired/i.test(msg)
  ) {
    return {
      kind: 'expired',
      userMessage:
        'This verification link has expired. Enter your registered email below to request a new confirmation link.',
    };
  }

  if (
    code === 'access_denied' ||
    code === 'otp_disabled' ||
    /invalid.*token|invalid.*link|malformed|bad_jwt|unable to verify/i.test(msg)
  ) {
    return {
      kind: 'invalid',
      userMessage:
        'This verification link is invalid or has already been used. Request a fresh confirmation email below or try signing in.',
    };
  }

  if (/email not confirmed|not been confirmed|confirm your email/i.test(msg) || code === 'email_not_confirmed') {
    return {
      kind: 'unconfirmed',
      userMessage:
        'Your email address has not been confirmed yet. Open the verification link in your inbox or resend the confirmation email.',
    };
  }

  if (/already.*confirm|already.*verif/i.test(msg)) {
    return {
      kind: 'already_confirmed',
      userMessage:
        'This email address is already confirmed. You can sign in directly to your ECOVOLT account.',
    };
  }

  if (
    code === 'over_email_send_rate_limit' ||
    lower.includes('rate limit') ||
    /too many requests|for security purposes, you can only request this after|wait.*seconds/i.test(
      msg,
    )
  ) {
    return {
      kind: 'rate_limited',
      userMessage:
        msg ||
        'Email rate limit reached. Please wait at least 60 seconds before requesting another confirmation email.',
    };
  }

  return {
    kind: 'generic',
    userMessage:
      msg || 'We could not complete email verification. Please request a new confirmation link.',
  };
}

export function isVerifiedSupabaseUser(
  user:
    | {
        email?: string | null;
        email_confirmed_at?: string | null;
      }
    | null
    | undefined,
): boolean {
  return Boolean(user && user.email && user.email_confirmed_at);
}

export function getResendCooldownRemaining(
  lastSentAtMs: number | null,
  nowMs: number = Date.now(),
  cooldownSeconds: number = RESEND_COOLDOWN_SECONDS,
): number {
  if (!lastSentAtMs) return 0;
  const elapsedSeconds = Math.floor((nowMs - lastSentAtMs) / 1000);
  return Math.max(0, cooldownSeconds - elapsedSeconds);
}
