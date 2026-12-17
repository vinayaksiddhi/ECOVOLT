import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CheckCircle2, MailCheck } from 'lucide-react';
import { AuthSplitShell } from '../../components/auth/AuthSplitShell';
import { CheckEmailPanel } from '../../components/auth/CheckEmailPanel';
import {
  classifyVerificationError,
  isVerifiedSupabaseUser,
  parseAuthVerificationCallback,
} from '../../components/auth/verificationUtils';
import { Button, Skeleton } from '../../components/ui';
import { useAuth } from '../../context/useAuth';
import { isSupabaseClientConfigured, supabase } from '../../lib/supabase';
import { getPortalPathForRole } from '../../types/auth';

type VerifyStatus = 'checking' | 'verified' | 'error' | 'pending';

export function VerifyEmailPage() {
  const location = useLocation();
  const { user, refreshUser, isLoading: authLoading } = useAuth();

  const parsed = useMemo(
    () => parseAuthVerificationCallback(location.search, location.hash),
    [location.hash, location.search],
  );

  const [status, setStatus] = useState<VerifyStatus>('checking');
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    if (parsed.flowType === 'invite' || parsed.flowType === 'recovery') {
      return;
    }

    let cancelled = false;

    async function verifyWithSupabase() {
      if (!isSupabaseClientConfigured || !supabase) {
        if (!cancelled) {
          setErrorBanner('Supabase Auth is not configured in frontend/.env.');
          setStatus('error');
        }
        return;
      }

      if (parsed.errorCode || parsed.errorDescription) {
        const classified = classifyVerificationError(parsed.errorDescription, parsed.errorCode);
        if (!cancelled) {
          setErrorBanner(classified.userMessage);
          setStatus('error');
        }
        return;
      }

      if (parsed.code) {
        const { error: exchangeErr } = await supabase.auth.exchangeCodeForSession(parsed.code);
        if (exchangeErr) {
          const classified = classifyVerificationError(exchangeErr.message);
          if (!cancelled) {
            setErrorBanner(classified.userMessage);
            setStatus('error');
          }
          return;
        }
      }

      const { data, error: userErr } = await supabase.auth.getUser();
      if (cancelled) return;

      if (userErr) {
        if (parsed.hasTokenHashOrAccessToken) {
          const classified = classifyVerificationError(userErr.message);
          setErrorBanner(classified.userMessage);
          setStatus('error');
        } else {
          setStatus('pending');
        }
        return;
      }

      if (isVerifiedSupabaseUser(data.user)) {
        setVerifiedEmail(data.user?.email ?? null);
        await refreshUser();
        if (!cancelled) {
          setStatus('verified');
        }
        return;
      }

      if (parsed.hasTokenHashOrAccessToken) {
        setErrorBanner(
          'Your email confirmation could not be verified. Please request a fresh confirmation link.',
        );
        setStatus('error');
        return;
      }

      setStatus('pending');
    }

    void verifyWithSupabase();

    return () => {
      cancelled = true;
    };
  }, [parsed, refreshUser]);

  if (parsed.flowType === 'invite' || parsed.flowType === 'recovery') {
    return <Navigate to={`/reset-password${location.search}${location.hash}`} replace />;
  }

  const portalTarget = user ? getPortalPathForRole(user.role) : '/login';

  return (
    <AuthSplitShell
      badge="Email Verification"
      heading={
        status === 'verified'
          ? 'Email confirmed. Your ECOVOLT account is ready.'
          : 'Confirm your email address before signing in.'
      }
      subheading="ECOVOLT verifies every user inbox via Supabase Auth before granting Citizen, Recycler, or Administrator portal access."
      highlights={[
        'Cryptographic confirmation links validated by Supabase Auth',
        'Protected Citizen, Recycler, and Admin onboarding boundaries',
      ]}
    >
      <div className="mb-6">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-forest-100 bg-forest-50 text-forest-950">
          <MailCheck className="h-5 w-5" />
        </div>
        <h1 className="font-display text-2xl font-bold text-charcoal-950">
          {status === 'verified'
            ? 'Email Address Verified'
            : status === 'error'
              ? 'Verification Link Issue'
              : 'Verify Your Email'}
        </h1>
        <p className="mt-1 text-sm text-charcoal-500">
          {status === 'verified'
            ? 'Supabase Auth confirmed your inbox cleanly.'
            : 'Complete email confirmation or request a fresh confirmation link below.'}
        </p>
      </div>

      {status === 'checking' || authLoading ? (
        <div className="space-y-3 py-2" aria-label="Verifying email status">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : status === 'verified' ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-950">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
              <div className="min-w-0">
                <p className="font-semibold">Your email address is verified</p>
                {verifiedEmail && (
                  <p className="mt-1 break-all font-mono text-xs text-emerald-900">
                    {verifiedEmail}
                  </p>
                )}
                <p className="mt-2 text-xs leading-relaxed text-emerald-900">
                  {user
                    ? 'Your session is active and synced. Continue directly into your ECOVOLT workspace.'
                    : 'Your email confirmation succeeded. Sign in with your email and password to continue.'}
                </p>
              </div>
            </div>
          </div>

          <Link to={portalTarget} className="block">
            <Button className="w-full">
              {user ? 'Continue to Workspace' : 'Proceed to Sign In'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {errorBanner && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorBanner}</span>
            </div>
          )}

          <CheckEmailPanel
            initialEmail={parsed.email ?? ''}
            lockEmail={false}
            title={
              status === 'error' ? 'Request a new verification link' : 'Check your email inbox'
            }
            description="Enter the email address you registered with to resend a fresh confirmation email, or head back to sign in once confirmed."
          />
        </div>
      )}
    </AuthSplitShell>
  );
}
