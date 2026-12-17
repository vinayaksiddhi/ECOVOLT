import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Mail } from 'lucide-react';
import { z } from 'zod';
import { AuthSplitShell } from '../../components/auth/AuthSplitShell';
import { Button, Input } from '../../components/ui';
import { useAuth } from '../../context/useAuth';

const forgotSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
});

type ForgotValues = z.infer<typeof forgotSchema>;

export function ForgotPasswordPage() {
  const { requestPasswordReset, isSupabaseReady } = useAuth();
  const [sent, setSent] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotValues>({
    resolver: zodResolver(forgotSchema),
  });

  const onSubmit = async (values: ForgotValues) => {
    setServerError(null);
    try {
      await requestPasswordReset(values.email);
      setSent(true);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to send reset email.');
    }
  };

  return (
    <AuthSplitShell
      badge="Account Recovery"
      heading="Recover access without compromising account safety."
      subheading="ECOVOLT issues time-limited password recovery links directly through Supabase Auth to your verified inbox."
      highlights={[
        'Role assignments remain strictly locked in PostgreSQL',
        'Recovery links redirect directly to a verified password reset view',
      ]}
    >
      <div className="mb-6">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-forest-100 bg-forest-50 text-forest-950">
          <Mail className="h-5 w-5" />
        </div>
        <h1 className="font-display text-2xl font-bold text-charcoal-950">Reset Password</h1>
        <p className="mt-1 text-sm text-charcoal-500">
          Enter your registered email to receive a password recovery link.
        </p>
      </div>

      {sent ? (
        <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <p>If an account exists for that email, a password reset link has been sent.</p>
          </div>
          <Link to="/login" className="block">
            <Button variant="outline" className="w-full">
              Back to Sign In
            </Button>
          </Link>
        </div>
      ) : (
        <>
          {serverError && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <Input
              label="Email Address"
              type="email"
              placeholder="you@example.com"
              error={errors.email?.message}
              {...register('email')}
            />
            <Button type="submit" className="w-full" isLoading={isSubmitting} disabled={!isSupabaseReady}>
              Send Reset Link
            </Button>
          </form>
        </>
      )}
    </AuthSplitShell>
  );
}
