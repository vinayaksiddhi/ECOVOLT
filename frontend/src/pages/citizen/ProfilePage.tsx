import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, CheckCircle2, RefreshCw, Save, Settings, UserCog } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  profileFormSchema,
  type ProfileFormValues,
} from '../../components/citizen/profileSchemas';
import { Badge, Button, Card, CardHeader, Input, Skeleton, useToast } from '../../components/ui';
import { useAuth } from '../../context/useAuth';
import { ApiError, updateMyProfile } from '../../lib/api';

export function ProfilePage() {
  const { user, accessToken, isLoading, authError, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const submitLockRef = useRef(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      fullName: '',
      phone: '',
      addressLine: '',
      city: '',
      state: '',
      postalCode: '',
    },
  });

  useEffect(() => {
    if (!user) return;
    reset({
      fullName: user.profile?.fullName ?? '',
      phone: user.profile?.phone ?? '',
      addressLine: user.profile?.addressLine ?? '',
      city: user.profile?.city ?? '',
      state: user.profile?.state ?? '',
      postalCode: user.profile?.postalCode ?? '',
    });
  }, [user, reset]);

  const onSubmit = async (values: ProfileFormValues) => {
    if (submitLockRef.current || isSubmitting) return;
    if (!accessToken) {
      setSaveError('Your session has expired. Please sign in again.');
      return;
    }

    setSaveError(null);
    setSaveSuccess(false);
    submitLockRef.current = true;

    try {
      await updateMyProfile(accessToken, {
        fullName: values.fullName.trim(),
        phone: values.phone.trim(),
        addressLine: values.addressLine.trim(),
        city: values.city.trim(),
        state: values.state.trim(),
        postalCode: values.postalCode.trim(),
      });
      await refreshUser();
      setSaveSuccess(true);
      showToast('Profile updated successfully.', 'success');
    } catch (err) {
      const msg =
        err instanceof ApiError && err.status === 401
          ? 'Your session has expired. Please sign in again to save profile changes.'
          : err instanceof Error
            ? err.message
            : 'Unable to save profile.';
      setSaveError(msg);
      showToast(msg, 'error');
    } finally {
      submitLockRef.current = false;
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <Skeleton className="h-10 w-64" />
        <Card className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </Card>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl">
        <Card className="border-red-200 bg-red-50">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
              <div>
                <h1 className="text-base font-semibold text-red-950">
                  Unable to load your profile
                </h1>
                <p className="mt-1 text-xs text-red-800">
                  {authError ?? 'Your session could not be verified.'}
                </p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => void refreshUser()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <Badge tone="forest">Citizen Account</Badge>
          <h1 className="mt-2 text-2xl font-bold text-charcoal-900">My Profile</h1>
          <p className="mt-1 text-sm text-charcoal-600">
            Keep your contact and default locality details up to date for faster disposal request
            coordination.
          </p>
        </div>

        <div className="flex gap-2">
          <Link to="/dashboard/profile">
            <Button size="sm" variant="primary">
              <UserCog className="h-3.5 w-3.5" />
              Profile
            </Button>
          </Link>
          <Link to="/dashboard/settings">
            <Button size="sm" variant="outline">
              <Settings className="h-3.5 w-3.5" />
              Settings
            </Button>
          </Link>
        </div>
      </div>

      <Card>
        <CardHeader
          title="Personal &amp; Contact Information"
          description={`Signed in as ${user.email} (${user.role})`}
        />

        {saveSuccess && (
          <div
            role="status"
            className="mb-4 flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>Your profile details have been saved in PostgreSQL.</span>
          </div>
        )}

        {saveError && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
            <span>{saveError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Full Name"
              placeholder="Siddhi Vinayak"
              error={errors.fullName?.message}
              {...register('fullName')}
            />
            <Input
              label="Phone Number (Optional)"
              placeholder="+91 98765 43210"
              error={errors.phone?.message}
              {...register('phone')}
            />
          </div>

          <Input
            label="Default Address / Locality (Optional)"
            placeholder="BMSIT&M Campus, Avalahalli, Yelahanka"
            error={errors.addressLine?.message}
            {...register('addressLine')}
          />

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="City (Optional)"
              placeholder="Bengaluru"
              error={errors.city?.message}
              {...register('city')}
            />
            <Input
              label="State (Optional)"
              placeholder="Karnataka"
              error={errors.state?.message}
              {...register('state')}
            />
            <Input
              label="Postal Code (Optional)"
              placeholder="560064"
              error={errors.postalCode?.message}
              {...register('postalCode')}
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-surface-border pt-4">
            <Button
              type="button"
              variant="outline"
              disabled={!isDirty || isSubmitting}
              onClick={() => {
                setSaveError(null);
                setSaveSuccess(false);
                reset();
              }}
            >
              Reset Changes
            </Button>
            <Button type="submit" isLoading={isSubmitting} disabled={!isDirty || isSubmitting}>
              <Save className="h-4 w-4" />
              Save Profile
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
