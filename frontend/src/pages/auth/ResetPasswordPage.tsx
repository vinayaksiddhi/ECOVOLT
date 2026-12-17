import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, KeyRound } from 'lucide-react';
import { z } from 'zod';
import { AuthSplitShell } from '../../components/auth/AuthSplitShell';
import { Button, Input, Skeleton, useToast } from '../../components/ui';
import { useAuth } from '../../context/useAuth';
import { getPortalPathForRole } from '../../types/auth';

const resetSchema = z
  .object({
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type ResetValues = z.infer<typeof resetSchema>;

export function ResetPasswordPage() {
  const {
    session,
    user,
    isLoading,
    authError,
    updatePassword,
    refreshUser,
    isSupabaseReady,
  } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);

  const linkContext = useMemo(() => {
    const hashParams = new URLSearchParams(location.hash.replace(/^#/, ''));
    const searchParams = new URLSearchParams(location.search);
    const flowType = hashParams.get('type') ?? searchParams.get('type');
    const urlError =
      hashParams.get('error_description') ?? searchParams.get('error_description');
    return {
      isInvite: flowType === 'invite',
      urlError: urlError ? urlError.replace(/\+/g, ' ') : null,
    };
  }, [location.hash, location.search]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
  });

  const onSubmit = async (values: ResetValues) => {
    setServerError(null);
    try {
      await updatePassword(values.password);
      const syncedUser = await refreshUser();
      const targetRole = syncedUser?.role ?? user?.role ?? null;
      if (targetRole) {
        showToast('Password saved. Redirecting to your workspace.', 'success');
        navigate(getPortalPathForRole(targetRole), { replace: true });
      } else {
        showToast('Password saved. Please sign in with your email and new password.', 'success');
        navigate('/login', { replace: true });
      }
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to update password.');
    }
  };

  const hasActiveSession = Boolean(session?.access_token);
  const displayError = serverError ?? linkContext.urlError ?? authError;

  return (
    <AuthSplitShell
      badge={linkContext.isInvite ? 'Account Activation' : 'Credential Setup'}
      heading={
        linkContext.isInvite
          ? 'Activate your ECOVOLT workspace.'
          : 'Set a verified account password.'
      }
      subheading="Choose a strong password of at least 8 characters to finish confirming your account before entering your assigned ECOVOLT portal."
      highlights={[
        'Minimum 8-character password validation',
        'Verified Supabase Auth session & role synchronization',
      ]}
    >
      <div className="mb-6">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-forest-100 bg-forest-50 text-forest-950">
          <KeyRound className="h-5 w-5" />
        </div>
        <h1 className="font-display text-2xl font-bold text-charcoal-950">
          {linkContext.isInvite ? 'Complete Account Setup' : 'Set Account Password'}
        </h1>
        <p className="mt-1 text-sm text-charcoal-500">
          {linkContext.isInvite
            ? 'Your email has been verified. Set your permanent password to activate access.'
            : 'Choose a strong password for your ECOVOLT account.'}
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-3 py-2">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : !hasActiveSession ? (
        <div className="space-y-4">
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {displayError ??
                'No active verification or password-recovery session was detected. Open the latest link from your inbox or request a new password reset link.'}
            </span>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/forgot-password">
              <Button variant="outline" size="sm">
                Request Reset Link
              </Button>
            </Link>
            <Link to="/login">
              <Button size="sm">Back to Sign In</Button>
            </Link>
          </div>
        </div>
      ) : (
        <>
          {session?.user.email && (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                Verified email session active for <strong>{session.user.email}</strong>
              </span>
            </div>
          )}

          {displayError && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{displayError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <Input
              label="New Password"
              type="password"
              placeholder="At least 8 characters"
              error={errors.password?.message}
              {...register('password')}
            />
            <Input
              label="Confirm New Password"
              type="password"
              placeholder="Re-enter password"
              error={errors.confirmPassword?.message}
              {...register('confirmPassword')}
            />
            <Button
              type="submit"
              className="w-full"
              isLoading={isSubmitting}
              disabled={!isSupabaseReady}
            >
              Save Password &amp; Continue
            </Button>
          </form>
        </>
      )}
    </AuthSplitShell>
  );
}
