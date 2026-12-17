import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, KeyRound } from 'lucide-react';
import { z } from 'zod';
import { AuthSplitShell } from '../../components/auth/AuthSplitShell';
import { Button, Input, useToast } from '../../components/ui';
import { useAuth } from '../../context/useAuth';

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
  const { updatePassword, isSupabaseReady } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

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
      showToast('Password updated. Please sign in with your new password.', 'success');
      navigate('/login', { replace: true });
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to update password.');
    }
  };

  return (
    <AuthSplitShell
      badge="Credential Update"
      heading="Set a new verified password."
      subheading="Choose a strong password of at least 8 characters before signing back into your ECOVOLT workspace."
      highlights={[
        'Minimum 8-character strength validation',
        'Protected session update via Supabase Auth',
      ]}
    >
      <div className="mb-6">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-forest-100 bg-forest-50 text-forest-950">
          <KeyRound className="h-5 w-5" />
        </div>
        <h1 className="font-display text-2xl font-bold text-charcoal-950">Set New Password</h1>
        <p className="mt-1 text-sm text-charcoal-500">Choose a strong password for your account.</p>
      </div>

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
        <Button type="submit" className="w-full" isLoading={isSubmitting} disabled={!isSupabaseReady}>
          Update Password
        </Button>
      </form>
    </AuthSplitShell>
  );
}
