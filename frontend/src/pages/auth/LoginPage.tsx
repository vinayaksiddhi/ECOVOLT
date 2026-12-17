import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, LockKeyhole } from 'lucide-react';
import { z } from 'zod';
import { AuthSplitShell } from '../../components/auth/AuthSplitShell';
import {
  classifyVerificationError,
  getResendCooldownRemaining,
  RESEND_COOLDOWN_SECONDS,
} from '../../components/auth/verificationUtils';
import { Button, Input, useToast } from '../../components/ui';
import { useAuth } from '../../context/useAuth';
import { getPortalPathForRole } from '../../types/auth';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { signIn, resendConfirmationEmail, isSupabaseReady } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);
  const [lastResendAtMs, setLastResendAtMs] = useState<number | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [isResending, setIsResending] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  useEffect(() => {
    if (!lastResendAtMs) {
      setResendCooldown(0);
      return;
    }
    const tick = () => setResendCooldown(getResendCooldownRemaining(lastResendAtMs, Date.now()));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [lastResendAtMs]);

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    setUnconfirmedEmail(null);
    try {
      const user = await signIn(values.email, values.password);
      showToast('Signed in successfully.', 'success');
      navigate(getPortalPathForRole(user.role), { replace: true });
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Unable to sign in.';
      const classified = classifyVerificationError(raw);
      if (classified.kind === 'unconfirmed') {
        setUnconfirmedEmail(values.email.trim());
        setServerError(classified.userMessage);
      } else {
        setServerError(raw);
      }
    }
  };

  const handleResendFromLogin = async () => {
    if (!unconfirmedEmail || isResending || resendCooldown > 0) return;
    setIsResending(true);
    try {
      await resendConfirmationEmail(unconfirmedEmail);
      const now = Date.now();
      setLastResendAtMs(now);
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      showToast(`Confirmation email sent to ${unconfirmedEmail}.`, 'success');
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Unable to resend confirmation email.';
      const classified = classifyVerificationError(raw);
      setServerError(classified.userMessage);
      if (classified.kind === 'rate_limited') {
        setLastResendAtMs(Date.now());
        setResendCooldown(RESEND_COOLDOWN_SECONDS);
      }
    } finally {
      setIsResending(false);
    }
  };

  return (
    <AuthSplitShell
      badge="Role-Isolated Portal Access"
      heading="Coordinated disposal workflows built on accountability."
      subheading="Sign in to access your Citizen disposal tracker, Authorised Partner operations queue, or Administrator verification console."
      highlights={[
        'Authorised partner verification enforced server-side',
        'Citizen phone details stay masked until partner acceptance',
        'Every handover step persisted with timestamped history',
      ]}
    >
      <div className="mb-6">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-forest-100 bg-forest-50 text-forest-950">
          <LockKeyhole className="h-5 w-5" />
        </div>
        <h1 className="font-display text-2xl font-bold text-charcoal-950">Sign in to ECOVOLT</h1>
        <p className="mt-1 text-sm text-charcoal-500">
          Access your Citizen, Authorised Recycler, or Administrator portal.
        </p>
      </div>

      {!isSupabaseReady && (
        <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Supabase environment variables are not configured yet in <code>frontend/.env</code>.
            Authentication will activate once configured.
          </span>
        </div>
      )}

      {serverError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="space-y-2">
            <p>{serverError}</p>
            {unconfirmedEmail && (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  isLoading={isResending}
                  disabled={resendCooldown > 0}
                  onClick={() => void handleResendFromLogin()}
                >
                  {resendCooldown > 0
                    ? `Resend Confirmation (${resendCooldown}s)`
                    : 'Resend Confirmation Email'}
                </Button>
                <Link
                  to={`/verify-email?email=${encodeURIComponent(unconfirmedEmail)}`}
                  className="text-xs font-semibold underline"
                >
                  Open Verification Help
                </Link>
              </div>
            )}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input
          label="Email Address"
          type="email"
          placeholder="you@example.com"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />

        <Input
          label="Password"
          type="password"
          placeholder="Enter your password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />

        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-xs font-medium text-forest-900 hover:underline">
            Forgot password?
          </Link>
        </div>

        <Button type="submit" className="w-full" isLoading={isSubmitting} disabled={!isSupabaseReady}>
          Sign In
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-charcoal-500">
        New to ECOVOLT?{' '}
        <Link to="/register" className="font-semibold text-forest-950 hover:underline">
          Register as a Citizen
        </Link>
      </p>
    </AuthSplitShell>
  );
}
