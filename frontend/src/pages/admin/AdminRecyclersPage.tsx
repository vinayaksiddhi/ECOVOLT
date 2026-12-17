import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BatteryCharging,
  Building2,
  Mail,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import {
  ONBOARDING_STATE_META,
  provisionRecyclerFormSchema,
  type ProvisionRecyclerFormValues,
} from '../../components/admin/adminUtils';
import { LocationPickerMap } from '../../components/maps/LocationPickerMap';
import { VERIFICATION_STATUS_META } from '../../components/recycler/recyclerUtils';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Select,
  Skeleton,
  Textarea,
  useToast,
} from '../../components/ui';
import { useAuth } from '../../context/useAuth';
import {
  ApiError,
  fetchAdminPartners,
  fetchCategories,
  provisionAdminRecycler,
  resendAdminInvite,
} from '../../lib/api';
import type { AdminPartnerRow } from '../../types/admin';
import type { PartnerVerificationStatus } from '../../types/partner';

export function AdminRecyclersPage() {
  const { accessToken } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<PartnerVerificationStatus | ''>('');
  const [demoFilter, setDemoFilter] = useState<'all' | 'true' | 'false'>('all');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [coords, setCoords] = useState<{ latitude: number | null; longitude: number | null }>({
    latitude: null,
    longitude: null,
  });
  const [provisionError, setProvisionError] = useState<string | null>(null);
  const [resendingUserId, setResendingUserId] = useState<string | null>(null);
  const lockRef = useRef(false);

  const partnersQuery = useQuery({
    queryKey: ['admin-partners', page, statusFilter, demoFilter, search.trim()],
    queryFn: () =>
      fetchAdminPartners(accessToken!, {
        page,
        limit: 15,
        verificationStatus: statusFilter || undefined,
        isDemo: demoFilter === 'all' ? undefined : demoFilter === 'true',
        search: search.trim() || undefined,
      }),
    enabled: Boolean(accessToken),
  });

  const categoriesQuery = useQuery({
    queryKey: ['categories', 'active'],
    queryFn: () => fetchCategories(),
  });

  const partners = partnersQuery.data?.partners ?? [];
  const pagination = partnersQuery.data?.pagination;
  const categories = categoriesQuery.data?.categories ?? [];

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProvisionRecyclerFormValues>({
    resolver: zodResolver(provisionRecyclerFormSchema),
    defaultValues: {
      email: '',
      fullName: '',
      organizationName: '',
      registrationNumber: '',
      phone: '',
      address: '',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '',
      operatingHours: 'Mon-Sat, 9:30 AM - 6:00 PM',
      serviceAreasText: 'Yelahanka, Bengaluru',
      supportsPickup: true,
      supportsDropoff: true,
      verificationRemarks: '',
    },
  });

  useEffect(() => {
    if (modalOpen) {
      setProvisionError(null);
    }
  }, [modalOpen]);

  const toggleCategory = (id: string) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const onSubmit = async (values: ProvisionRecyclerFormValues) => {
    if (lockRef.current || isSubmitting || !accessToken) return;
    if (selectedCategoryIds.length === 0) {
      setProvisionError('Select at least one accepted e-waste category.');
      return;
    }

    setProvisionError(null);
    lockRef.current = true;

    const serviceAreas = values.serviceAreasText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      await provisionAdminRecycler(accessToken, {
        email: values.email.trim(),
        fullName: values.fullName.trim(),
        organizationName: values.organizationName.trim(),
        registrationNumber: values.registrationNumber.trim() || null,
        phone: values.phone.trim(),
        address: values.address.trim(),
        city: values.city.trim(),
        state: values.state.trim(),
        postalCode: values.postalCode.trim(),
        latitude: coords.latitude,
        longitude: coords.longitude,
        serviceAreas,
        supportsPickup: values.supportsPickup,
        supportsDropoff: values.supportsDropoff,
        operatingHours: values.operatingHours.trim() || null,
        categoryIds: selectedCategoryIds,
        verificationRemarks: values.verificationRemarks.trim() || null,
      });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-partners'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-analytics'] }),
        queryClient.invalidateQueries({ queryKey: ['partners'] }),
      ]);
      showToast(
        `Invitation email sent for ${values.organizationName.trim()}. Verify partner after email confirmation.`,
        'success',
      );
      reset();
      setSelectedCategoryIds([]);
      setCoords({ latitude: null, longitude: null });
      setModalOpen(false);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to provision recycler account.';
      setProvisionError(msg);
      showToast(msg, 'error');
    } finally {
      lockRef.current = false;
    }
  };

  const handleResendInvite = async (partner: AdminPartnerRow) => {
    if (!accessToken || resendingUserId) return;
    setResendingUserId(partner.owner.id);
    try {
      const res = await resendAdminInvite(accessToken, partner.owner.id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-partners'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
      ]);
      showToast(`Activation email re-sent to ${res.email}.`, 'success');
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to resend invitation email.';
      showToast(msg, 'error');
    } finally {
      setResendingUserId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-charcoal-900">Recycler Management</h2>
          <p className="mt-1 text-sm text-charcoal-600">
            Provision authorised recycler accounts and review partner directory coverage.
          </p>
        </div>
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Provision New Recycler
        </Button>
      </div>

      <Card className="grid gap-3 md:grid-cols-4">
        <div className="md:col-span-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-charcoal-400" />
            <Input
              aria-label="Search partners"
              placeholder="Search organisation, city, registration ref, or email..."
              className="pl-9"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>
        <Select
          aria-label="Filter by verification status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as PartnerVerificationStatus | '');
            setPage(1);
          }}
          options={[
            { value: '', label: 'All Verification Statuses' },
            { value: 'VERIFIED', label: 'Verified' },
            { value: 'PENDING', label: 'Pending' },
            { value: 'REJECTED', label: 'Rejected' },
            { value: 'SUSPENDED', label: 'Suspended' },
          ]}
        />
        <Select
          aria-label="Filter by record origin"
          value={demoFilter}
          onChange={(e) => {
            setDemoFilter(e.target.value as 'all' | 'true' | 'false');
            setPage(1);
          }}
          options={[
            { value: 'all', label: 'All Partners' },
            { value: 'false', label: 'Live Provisioned Only' },
            { value: 'true', label: 'Demo Seeded Only' },
          ]}
        />
      </Card>

      {partnersQuery.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <Card key={idx}>
              <Skeleton className="h-6 w-52" />
              <Skeleton className="mt-2 h-16 w-full" />
            </Card>
          ))}
        </div>
      ) : partnersQuery.error ? (
        <Card className="border-red-200 bg-red-50">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 text-red-700" />
              <div>
                <h3 className="text-sm font-semibold text-red-900">Unable to load recyclers</h3>
                <p className="mt-1 text-sm text-red-800">
                  {partnersQuery.error instanceof Error
                    ? partnersQuery.error.message
                    : 'Please try again.'}
                </p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => void partnersQuery.refetch()}>
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </div>
        </Card>
      ) : partners.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Building2 className="h-6 w-6" />}
            title="No matching recycler partners"
            description="Adjust filters or provision a verified recycler account above."
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {partners.map((partner) => {
            const verMeta = VERIFICATION_STATUS_META[partner.verificationStatus];
            const onboardingMeta = partner.authStatus
              ? ONBOARDING_STATE_META[partner.authStatus.onboardingState]
              : null;
            const canResend =
              Boolean(partner.authStatus) &&
              !partner.authStatus?.emailConfirmed &&
              !partner.isDemo;
            return (
              <Card key={partner.id} className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-charcoal-900">
                        {partner.organizationName}
                      </h3>
                      <Badge tone={verMeta.tone}>{verMeta.label}</Badge>
                      {onboardingMeta && (
                        <Badge tone={onboardingMeta.tone}>{onboardingMeta.label}</Badge>
                      )}
                      {partner.isDemo && <Badge tone="info">Demo Record</Badge>}
                      {!partner.owner.isActive && <Badge tone="danger">Account Disabled</Badge>}
                    </div>
                    <p className="text-xs text-charcoal-600">
                      Operator: <strong>{partner.owner.fullName}</strong> ({partner.owner.email}) •{' '}
                      Reg Ref: <strong>{partner.registrationNumber ?? 'None'}</strong>
                    </p>
                    <p className="flex items-center gap-1.5 text-xs text-charcoal-500">
                      <MapPin className="h-3.5 w-3.5 text-forest-900" />
                      {partner.address}, {partner.city}, {partner.state} {partner.postalCode}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-2 text-right text-xs text-charcoal-600">
                    <div>
                      <p>
                        Requests:{' '}
                        <strong className="text-charcoal-900">{partner.stats.requestCount}</strong>
                      </p>
                      <p>
                        Handovers:{' '}
                        <strong className="text-charcoal-900">
                          {partner.stats.disposalRecordCount}
                        </strong>
                      </p>
                      <p className="mt-1">
                        {partner.supportsPickup ? 'Pickup' : ''}
                        {partner.supportsPickup && partner.supportsDropoff ? ' • ' : ''}
                        {partner.supportsDropoff ? 'Drop-off' : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap justify-end gap-2">
                      {canResend && (
                        <Button
                          size="sm"
                          variant="outline"
                          isLoading={resendingUserId === partner.owner.id}
                          onClick={() => void handleResendInvite(partner)}
                        >
                          <Mail className="h-3.5 w-3.5" />
                          Resend Invite
                        </Button>
                      )}
                      {partner.verificationStatus === 'PENDING' && (
                        <Link to="/admin/verification">
                          <Button size="sm" variant="outline">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Review Approval
                          </Button>
                        </Link>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {partner.categories.map((cat) => (
                    <Badge key={cat.id} tone={cat.isBatteryCategory ? 'warning' : 'neutral'}>
                      {cat.name}
                    </Badge>
                  ))}
                </div>
              </Card>
            );
          })}

          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-sm text-charcoal-600">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} partners)
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        size="lg"
        title="Invite New Recycler Partner"
        description="Sends a Supabase activation link to the operator. New partners remain Pending Approval until email verification and Admin approval."
      >
        <form
          onSubmit={(e) => void handleSubmit(onSubmit)(e)}
          className="max-h-[75vh] space-y-4 overflow-y-auto pr-1"
        >
          <div className="rounded-lg border border-forest-100 bg-forest-50/70 px-3 py-2.5 text-xs text-forest-950">
            <strong>Invitation &amp; Verification Policy:</strong> No temporary password is created.
            The operator confirms their email and sets a password via{' '}
            <code>/reset-password</code>, then waits for explicit approval in{' '}
            <strong>Partner Verification</strong> before becoming eligible for requests.
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Operator Login Email"
              type="email"
              error={errors.email?.message}
              {...register('email')}
            />
            <Input
              label="Operator Full Name"
              error={errors.fullName?.message}
              {...register('fullName')}
            />
            <Input
              label="Organisation Name"
              error={errors.organizationName?.message}
              {...register('organizationName')}
            />
            <Input
              label="Registration / Authorisation Ref"
              placeholder="KSPCB / CPCB Ref"
              error={errors.registrationNumber?.message}
              {...register('registrationNumber')}
            />
            <div className="sm:col-span-2">
              <Input
                label="Facility Contact Phone"
                error={errors.phone?.message}
                {...register('phone')}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-3">
              <Input
                label="Facility Street Address"
                error={errors.address?.message}
                {...register('address')}
              />
            </div>
            <Input label="City" error={errors.city?.message} {...register('city')} />
            <Input label="State" error={errors.state?.message} {...register('state')} />
            <Input
              label="Postal Code"
              error={errors.postalCode?.message}
              {...register('postalCode')}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Operating Hours"
              error={errors.operatingHours?.message}
              {...register('operatingHours')}
            />
            <Input
              label="Service Areas (comma separated)"
              error={errors.serviceAreasText?.message}
              {...register('serviceAreasText')}
            />
          </div>

          <div className="rounded-lg border border-surface-border bg-surface-canvas px-3 py-2.5">
            <p className="mb-2 text-xs font-semibold text-charcoal-800">Supported Collection Modes</p>
            <div className="flex flex-wrap gap-6">
              <label className="flex items-center gap-2 text-xs font-medium text-charcoal-800">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded text-forest-900"
                  {...register('supportsPickup')}
                />
                Supports Doorstep Pickup
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-charcoal-800">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded text-forest-900"
                  {...register('supportsDropoff')}
                />
                Supports Facility Drop-off
              </label>
            </div>
            {errors.supportsPickup && (
              <p className="mt-1 text-[11px] text-red-700">{errors.supportsPickup.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium text-charcoal-900">
              Accepted Categories ({selectedCategoryIds.length} selected)
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {categories.map((cat) => {
                const checked = selectedCategoryIds.includes(cat.id);
                return (
                  <label
                    key={cat.id}
                    className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                      checked
                        ? 'border-forest-900 bg-forest-50 font-semibold text-charcoal-900'
                        : 'border-surface-border bg-white text-charcoal-700'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCategory(cat.id)}
                        className="h-3.5 w-3.5 rounded text-forest-900"
                      />
                      {cat.name}
                    </span>
                    {cat.isBatteryCategory && (
                      <BatteryCharging className="h-3.5 w-3.5 text-amber-700" />
                    )}
                  </label>
                );
              })}
            </div>
          </div>

          <Textarea
            label="Verification Remarks (optional)"
            rows={2}
            error={errors.verificationRemarks?.message}
            {...register('verificationRemarks')}
          />

          <div className="space-y-1.5">
            <p className="text-sm font-medium text-charcoal-900">Facility Map Coordinates</p>
            <LocationPickerMap
              latitude={coords.latitude}
              longitude={coords.longitude}
              onChange={setCoords}
            />
          </div>

          {provisionError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{provisionError}</span>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={isSubmitting}>
              Send Recycler Invitation
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
