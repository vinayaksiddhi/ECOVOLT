import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, UserPlus } from 'lucide-react';
import { z } from 'zod';
import { AuthSplitShell } from '../../components/auth/AuthSplitShell';
import { Button, Input, useToast } from '../../components/ui';
import { useAuth } from '../../context/useAuth';

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
    email: z.string().trim().email('Enter a valid email address'),
    phone: z.string().trim().max(20).optional(),
    city: z.string().trim().max(100).optional(),
    state: z.string().trim().max(100).optional(),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { signUpCitizen, isSupabaseReady } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      const result = await signUpCitizen({
        fullName: values.fullName,
        email: values.email,
        password: values.password,
        phone: values.phone || undefined,
        city: values.city || undefined,
        state: values.state || undefined,
      });

      if (result.requiresEmailConfirmation) {
        setConfirmationSent(true);
        showToast('Account created. Check your email to verify before signing in.', 'info');
        return;
      }

      showToast('Citizen account created successfully.', 'success');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Registration failed.');
    }
  };

  return (
    <AuthSplitShell
      badge="Citizen Registration"
      heading="Prepare devices safely. Track every handover."
      subheading="Create your ECOVOLT citizen account to register electronics, view category safety steps, and coordinate with verified recovery centres."
      highlights={[
        'Dedicated handling guide for lithium-ion batteries',
        'Select doorstep pickup or verified facility drop-off',
        'Private item photo uploads via signed storage URLs',
      ]}
    >
      <div className="mb-6">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-forest-100 bg-forest-50 text-forest-950">
          <UserPlus className="h-5 w-5" />
        </div>
        <h1 className="font-display text-2xl font-bold text-charcoal-950">Create Citizen Account</h1>
        <p className="mt-1 text-sm text-charcoal-500">
          Register e-waste items, read safe disposal steps, and track verified partner handovers.
        </p>
      </div>

      {!isSupabaseReady && (
        <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Supabase environment variables are not configured yet in <code>frontend/.env</code>.
          </span>
        </div>
      )}

      {confirmationSent ? (
        <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <p className="font-semibold">Verification email sent</p>
              <p className="mt-1 text-xs leading-relaxed">
                Please confirm your email address via the link sent to your inbox, then sign in.
              </p>
            </div>
          </div>
          <Link to="/login" className="block">
            <Button className="w-full">Go to Sign In</Button>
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
              label="Full Name"
              placeholder="Aarav Nair"
              autoComplete="name"
              error={errors.fullName?.message}
              {...register('fullName')}
            />

            <Input
              label="Email Address"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              error={errors.email?.message}
              {...register('email')}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Phone (Optional)"
                placeholder="+91 98765 43210"
                autoComplete="tel"
                error={errors.phone?.message}
                {...register('phone')}
              />
              <Input
                label="City (Optional)"
                placeholder="Bengaluru"
                error={errors.city?.message}
                {...register('city')}
              />
            </div>

            <Input
              label="State (Optional)"
              placeholder="Karnataka"
              error={errors.state?.message}
              {...register('state')}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Password"
                type="password"
                placeholder="At least 8 characters"
                autoComplete="new-password"
                error={errors.password?.message}
                {...register('password')}
              />
              <Input
                label="Confirm Password"
                type="password"
                placeholder="Re-enter password"
                autoComplete="new-password"
                error={errors.confirmPassword?.message}
                {...register('confirmPassword')}
              />
            </div>

            <p className="text-xs text-charcoal-500">
              Public registration creates a Citizen account. Recycler and Administrator accounts are
              provisioned by platform administrators.
            </p>

            <Button
              type="submit"
              className="w-full"
              isLoading={isSubmitting}
              disabled={!isSupabaseReady}
            >
              Create Citizen Account
            </Button>
          </form>
        </>
      )}

      <p className="mt-6 text-center text-sm text-charcoal-500">
        Already registered?{' '}
        <Link to="/login" className="font-semibold text-forest-950 hover:underline">
          Sign in
        </Link>
      </p>
    </AuthSplitShell>
  );
}
