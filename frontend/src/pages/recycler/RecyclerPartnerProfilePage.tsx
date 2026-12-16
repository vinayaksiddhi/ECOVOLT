import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  BatteryCharging,
  Building2,
  CheckCircle2,
  RefreshCw,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { formatDisplayDateTime } from '../../components/citizen/requestUtils';
import { LocationPickerMap } from '../../components/maps/LocationPickerMap';
import {
  recyclerProfileFormSchema,
  VERIFICATION_STATUS_META,
  type RecyclerProfileFormValues,
} from '../../components/recycler/recyclerUtils';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Input,
  Skeleton,
  useToast,
} from '../../components/ui';
import { useAuth } from '../../context/useAuth';
import {
  ApiError,
  fetchCategories,
  fetchRecyclerProfile,
  updateRecyclerProfile,
} from '../../lib/api';

export function RecyclerPartnerProfilePage() {
  const { accessToken } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [coords, setCoords] = useState<{ latitude: number | null; longitude: number | null }>({
    latitude: null,
    longitude: null,
  });
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const submitLockRef = useRef(false);

  const profileQuery = useQuery({
    queryKey: ['recycler-profile'],
    queryFn: () => fetchRecyclerProfile(accessToken!),
    enabled: Boolean(accessToken),
  });

  const categoriesQuery = useQuery({
    queryKey: ['categories', 'active'],
    queryFn: () => fetchCategories(),
  });

  const partner = profileQuery.data?.partner;
  const categories = categoriesQuery.data?.categories ?? [];

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RecyclerProfileFormValues>({
    resolver: zodResolver(recyclerProfileFormSchema),
    defaultValues: {
      organizationName: '',
      registrationNumber: '',
      email: '',
      phone: '',
      address: '',
      city: '',
      state: '',
      postalCode: '',
      operatingHours: '',
      serviceAreasText: '',
      supportsPickup: true,
      supportsDropoff: true,
    },
  });

  useEffect(() => {
    if (!partner) return;
    reset({
      organizationName: partner.organizationName,
      registrationNumber: partner.registrationNumber ?? '',
      email: partner.email,
      phone: partner.phone,
      address: partner.address,
      city: partner.city,
      state: partner.state,
      postalCode: partner.postalCode,
      operatingHours: partner.operatingHours ?? '',
      serviceAreasText: partner.serviceAreas.join(', '),
      supportsPickup: partner.supportsPickup,
      supportsDropoff: partner.supportsDropoff,
    });
    setCoords({ latitude: partner.latitude, longitude: partner.longitude });
    setSelectedCategoryIds(partner.categories.map((c) => c.id));
  }, [partner, reset]);

  const toggleCategory = (categoryId: string) => {
    setSaveError(null);
    setSaveSuccess(false);
    setSelectedCategoryIds((prev) =>
      prev.includes(categoryId) ? prev.filter((id) => id !== categoryId) : [...prev, categoryId],
    );
  };

  const onSubmit = async (values: RecyclerProfileFormValues) => {
    if (submitLockRef.current || isSubmitting) return;
    if (!accessToken) {
      setSaveError('Your session has expired. Please sign in again.');
      return;
    }

    if (selectedCategoryIds.length === 0) {
      setSaveError('Select at least one accepted e-waste category for your facility.');
      return;
    }

    setSaveError(null);
    setSaveSuccess(false);
    submitLockRef.current = true;

    const serviceAreas = values.serviceAreasText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      await updateRecyclerProfile(accessToken, {
        organizationName: values.organizationName.trim(),
        registrationNumber: values.registrationNumber.trim() || null,
        email: values.email.trim(),
        phone: values.phone.trim(),
        address: values.address.trim(),
        city: values.city.trim(),
        state: values.state.trim(),
        postalCode: values.postalCode.trim(),
        latitude: coords.latitude,
        longitude: coords.longitude,
        operatingHours: values.operatingHours.trim() || null,
        serviceAreas,
        supportsPickup: values.supportsPickup,
        supportsDropoff: values.supportsDropoff,
        categoryIds: selectedCategoryIds,
      });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['recycler-profile'] }),
        queryClient.invalidateQueries({ queryKey: ['partners'] }),
      ]);
      setSaveSuccess(true);
      showToast('Partner facility profile updated.', 'success');
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to update partner profile.';
      setSaveError(msg);
      showToast(msg, 'error');
    } finally {
      submitLockRef.current = false;
    }
  };

  if (profileQuery.isLoading || categoriesQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-56" />
        <Card className="space-y-4">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-40 w-full" />
        </Card>
      </div>
    );
  }

  if (profileQuery.error || !partner) {
    return (
      <Card className="border-red-200 bg-red-50">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 text-red-700" />
            <div>
              <h3 className="text-sm font-semibold text-red-900">
                Unable to load partner profile
              </h3>
              <p className="mt-1 text-sm text-red-800">
                {profileQuery.error instanceof Error
                  ? profileQuery.error.message
                  : 'No partner record linked to your account.'}
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => void profileQuery.refetch()}>
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      </Card>
    );
  }

  const verificationMeta = VERIFICATION_STATUS_META[partner.verificationStatus];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-charcoal-900">Partner Facility Profile</h2>
        <p className="mt-1 text-sm text-charcoal-600">
          Maintain accurate contact details, collection availability, facility coordinates, and accepted e-waste categories.
        </p>
      </div>

      <Card>
        <CardHeader
          title="Verification & Account Standing"
          description="Controlled by platform administrators and reflected across the public Recycler Directory."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={verificationMeta.tone}>{verificationMeta.label}</Badge>
              {partner.isDemo && <Badge tone="info">Demo Partner</Badge>}
              {!partner.isActive && <Badge tone="danger">Inactive</Badge>}
            </div>
          }
        />
        <div className="grid gap-3 text-sm text-charcoal-700 sm:grid-cols-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-forest-900" />
            <span>
              Verification Status:{' '}
              <strong className="text-charcoal-900">{partner.verificationStatus}</strong>
            </span>
          </div>
          <div>
            Verified At:{' '}
            <strong className="text-charcoal-900">
              {partner.verifiedAt ? formatDisplayDateTime(partner.verifiedAt) : 'Not verified yet'}
            </strong>
          </div>
          {partner.verificationRemarks && (
            <div className="sm:col-span-2 rounded-lg border border-surface-border bg-surface-canvas px-3 py-2 text-xs text-charcoal-700">
              <span className="font-semibold text-charcoal-900">Admin Remarks: </span>
              {partner.verificationRemarks}
            </div>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Facility Information & Capabilities"
          description="Changes save directly to PostgreSQL."
          action={<Building2 className="h-5 w-5 text-forest-900" />}
        />

        <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Organisation Name"
              error={errors.organizationName?.message}
              {...register('organizationName')}
            />
            <Input
              label="Authorisation / Registration Number"
              placeholder="e.g. KSPCB-EW-2026-001"
              error={errors.registrationNumber?.message}
              {...register('registrationNumber')}
            />
            <Input
              label="Facility Contact Email"
              type="email"
              error={errors.email?.message}
              {...register('email')}
            />
            <Input
              label="Facility Contact Phone"
              error={errors.phone?.message}
              {...register('phone')}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Input
                label="Street Address"
                error={errors.address?.message}
                {...register('address')}
              />
            </div>
            <Input label="City" error={errors.city?.message} {...register('city')} />
            <div className="grid grid-cols-2 gap-3">
              <Input label="State" error={errors.state?.message} {...register('state')} />
              <Input
                label="Postal Code"
                error={errors.postalCode?.message}
                {...register('postalCode')}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Operating Hours"
              placeholder="Mon-Sat, 9:30 AM - 6:00 PM"
              error={errors.operatingHours?.message}
              {...register('operatingHours')}
            />
            <Input
              label="Service Areas (comma separated)"
              placeholder="Yelahanka, Hebbal, Sahakara Nagar"
              error={errors.serviceAreasText?.message}
              {...register('serviceAreasText')}
            />
          </div>

          <div className="space-y-2 rounded-lg border border-surface-border bg-surface-canvas p-4">
            <p className="text-sm font-semibold text-charcoal-900">Supported Collection Modes</p>
            <div className="flex flex-wrap gap-6 pt-1">
              <label className="flex items-center gap-2 text-sm text-charcoal-800">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-surface-border text-forest-900 focus:ring-forest-900"
                  {...register('supportsPickup')}
                />
                Offers Doorstep Pickup
              </label>
              <label className="flex items-center gap-2 text-sm text-charcoal-800">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-surface-border text-forest-900 focus:ring-forest-900"
                  {...register('supportsDropoff')}
                />
                Accepts Facility Drop-off
              </label>
            </div>
            {errors.supportsPickup && (
              <p className="text-xs font-medium text-red-700">{errors.supportsPickup.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-charcoal-900">
              Accepted E-Waste Categories ({selectedCategoryIds.length} selected)
            </label>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {categories.map((cat) => {
                const checked = selectedCategoryIds.includes(cat.id);
                return (
                  <label
                    key={cat.id}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-sm transition-colors ${
                      checked
                        ? 'border-forest-900 bg-forest-50 text-charcoal-900'
                        : 'border-surface-border bg-white text-charcoal-700 hover:bg-surface-canvas'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCategory(cat.id)}
                        className="h-4 w-4 rounded border-surface-border text-forest-900 focus:ring-forest-900"
                      />
                      <span className="font-medium">{cat.name}</span>
                    </span>
                    {cat.isBatteryCategory && (
                      <BatteryCharging
                        className="h-4 w-4 shrink-0 text-amber-700"
                        aria-label="Battery disposal pathway"
                      />
                    )}
                  </label>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium text-charcoal-900">Facility Map Location</p>
            <LocationPickerMap
              latitude={coords.latitude}
              longitude={coords.longitude}
              onChange={setCoords}
            />
          </div>

          {saveError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{saveError}</span>
            </div>
          )}

          {saveSuccess && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-lg border border-emeraldBrand-500/40 bg-emerald-50 px-3.5 py-2.5 text-sm text-forest-900"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Partner facility profile saved and synchronised.</span>
            </div>
          )}

          <div className="flex justify-end">
            <Button type="submit" isLoading={isSubmitting}>
              <Save className="h-4 w-4" />
              Save Partner Profile
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
