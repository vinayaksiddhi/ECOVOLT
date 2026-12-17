import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyVerificationError,
  getResendCooldownRemaining,
  isVerifiedSupabaseUser,
  parseAuthVerificationCallback,
  RESEND_COOLDOWN_SECONDS,
} from '../src/components/auth/verificationUtils.ts';

test('parseAuthVerificationCallback extracts signup, invite, code, and error parameters cleanly', () => {
  const errorCallback = parseAuthVerificationCallback(
    '?email=citizen@ecovolt.test',
    '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired',
  );
  assert.equal(errorCallback.email, 'citizen@ecovolt.test');
  assert.equal(errorCallback.errorCode, 'otp_expired');
  assert.equal(errorCallback.errorDescription, 'Email link is invalid or has expired');

  const inviteCallback = parseAuthVerificationCallback('', '#access_token=abc&type=invite');
  assert.equal(inviteCallback.flowType, 'invite');
  assert.equal(inviteCallback.hasTokenHashOrAccessToken, true);

  const pkceCallback = parseAuthVerificationCallback('?code=pkce-123&type=signup', '');
  assert.equal(pkceCallback.code, 'pkce-123');
  assert.equal(pkceCallback.flowType, 'signup');
  assert.equal(pkceCallback.hasTokenHashOrAccessToken, true);
});

test('classifyVerificationError maps expired, invalid, already confirmed, unconfirmed, and rate-limited cases', () => {
  assert.equal(
    classifyVerificationError('Email link is invalid or has expired', 'otp_expired').kind,
    'expired',
  );
  assert.equal(classifyVerificationError('Invalid token signature', 'access_denied').kind, 'invalid');
  assert.equal(
    classifyVerificationError('User email has already been confirmed').kind,
    'already_confirmed',
  );
  assert.equal(
    classifyVerificationError('For security purposes, you can only request this after 45 seconds.')
      .kind,
    'rate_limited',
  );
  assert.equal(
    classifyVerificationError('Email not confirmed', 'email_not_confirmed').kind,
    'unconfirmed',
  );
});

test('isVerifiedSupabaseUser strictly requires confirmed email_confirmed_at and rejects unconfirmed users', () => {
  assert.equal(isVerifiedSupabaseUser(null), false);
  assert.equal(
    isVerifiedSupabaseUser({ email: 'citizen@ecovolt.test', email_confirmed_at: null }),
    false,
  );
  assert.equal(
    isVerifiedSupabaseUser({
      email: 'citizen@ecovolt.test',
      email_confirmed_at: '2026-12-18T00:10:00Z',
    }),
    true,
  );
});

test('getResendCooldownRemaining computes remaining 60s resend cooldown accurately', () => {
  const start = 1_700_000_000_000;
  assert.equal(getResendCooldownRemaining(null, start), 0);
  assert.equal(getResendCooldownRemaining(start, start), RESEND_COOLDOWN_SECONDS);
  assert.equal(getResendCooldownRemaining(start, start + 25_000), 35);
  assert.equal(getResendCooldownRemaining(start, start + 65_000), 0);
});
