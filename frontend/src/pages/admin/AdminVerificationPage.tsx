import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  ONBOARDING_STATE_META,
  verifyPartnerFormSchema,
  type VerifyPartnerFormValues,
} from '../../components/admin/adminUtils';
import { formatDisplayDateTime } from '../../components/citizen/requestUtils';
import { VERIFICATION_STATUS_META } from '../../components/recycler/recyclerUtils';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  Select,
  Skeleton,
  Textarea,
  useToast,
} from '../../components/ui';
import { useAuth } from '../../context/useAuth';
import { ApiError, fetchAdminPartners, verifyAdminPartner } from '../../lib/api';
import type { AdminPartnerRow } from '../../types/admin';
import type { PartnerVerificationStatus } from '../../types/partner';

const STATUS_PILLS: Array<{ value: PartnerVerificationStatus | ''; label: string }> = [
  { value: 'PENDING', label: 'Pending Review' },
  { value: 'VERIFIED', label: 'Verified' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'SUSPENDED', label: 'Suspended' },
  { value: '', label: 'All Partners' },
];

export function AdminVerificationPage() {
  const { accessToken } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<PartnerVerificationStatus | ''>('PENDING');
  const [page, setPage] = useState(1);
  const [reviewTarget, setReviewTarget] = useState<AdminPartnerRow | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const lockRef = useRef(false);

  const partnersQuery = useQuery({
    queryKey: ['admin-partners', 'verification', page, statusFilter],
    queryFn: () =>
      fetchAdminPartners(accessToken!, {
        page,
        limit: 15,
        verificationStatus: statusFilter || undefined,
      }),
    enabled: Boolean(accessToken),
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<VerifyPartnerFormValues>({
    resolver: zodResolver(verifyPartnerFormSchema),
    defaultValues: {
      verificationStatus: 'VERIFIED',
      verificationRemarks: '',
    },
  });

  const selectedDecision = watch('verificationStatus');

  useEffect(() => {
    if (!reviewTarget) return;
    setVerifyError(null);
    reset({
      verificationStatus:
        reviewTarget.verificationStatus === 'PENDING'
          ? 'VERIFIED'
          : reviewTarget.verificationStatus,
      verificationRemarks: reviewTarget.verificationRemarks ?? '',
    });
  }, [reviewTarget, reset]);

  const onSubmit = async (values: VerifyPartnerFormValues) => {
    if (!reviewTarget || lockRef.current || isSubmitting || !accessToken) return;
    setVerifyError(null);
    lockRef.current = true;

    try {
      await verifyAdminPartner(accessToken, reviewTarget.id, {
        verificationStatus: values.verificationStatus,
        verificationRemarks: values.verificationRemarks.trim() || null,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-partners'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-analytics'] }),
        queryClient.invalidateQueries({ queryKey: ['partners'] }),
      ]);
      showToast(
        `${reviewTarget.organizationName} updated to ${values.verificationStatus}.`,
        'success',
      );
      setReviewTarget(null);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to update verification status.';
      setVerifyError(msg);
      showToast(msg, 'error');
    } finally {
      lockRef.current = false;
    }
  };

  const partners = partnersQuery.data?.partners ?? [];
  const pagination = partnersQuery.data?.pagination;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-charcoal-900">Partner Verification</h2>
        <p className="mt-1 text-sm text-charcoal-600">
          Only verified partners appear as eligible collection providers across Citizen workflows and the public directory.
        </p>
      </div>

      <Card className="flex flex-wrap gap-2">
        {STATUS_PILLS.map((pill) => {
          const active = statusFilter === pill.value;
          return (
            <button
              key={pill.label}
              type="button"
              onClick={() => {
                setStatusFilter(pill.value);
                setPage(1);
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-forest-900 text-white'
                  : 'border border-surface-border bg-white text-charcoal-700 hover:bg-surface-canvas'
              }`}
            >
              {pill.label}
            </button>
          );
        })}
      </Card>

      {partnersQuery.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <Card key={idx}>
              <Skeleton className="h-6 w-56" />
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
                <h3 className="text-sm font-semibold text-red-900">
                  Unable to load partner verification records
                </h3>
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
            icon={<ShieldCheck className="h-6 w-6" />}
            title="No partners in this verification state"
            description="Switch status tabs above to review other verified, rejected, or suspended partners."
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {partners.map((partner) => {
            const meta = VERIFICATION_STATUS_META[partner.verificationStatus];
            const onboardingMeta = partner.authStatus
              ? ONBOARDING_STATE_META[partner.authStatus.onboardingState]
              : null;
            return (
              <Card key={partner.id} className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-charcoal-900">
                        {partner.organizationName}
                      </h3>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                      {onboardingMeta && (
                        <Badge tone={onboardingMeta.tone}>{onboardingMeta.label}</Badge>
                      )}
                      {partner.isDemo && <Badge tone="info">Demo Partner</Badge>}
                    </div>
                    <p className="text-xs text-charcoal-600">
                      Authorisation Ref:{' '}
                      <strong>{partner.registrationNumber ?? 'Not provided'}</strong> • Contact:{' '}
                      {partner.email} ({partner.phone})
                    </p>
                    <p className="flex items-center gap-1.5 text-xs text-charcoal-500">
                      <MapPin className="h-3.5 w-3.5 text-forest-900" />
                      {partner.address}, {partner.city}, {partner.state} {partner.postalCode}
                    </p>
                    {partner.verifiedAt && (
                      <p className="text-[11px] text-charcoal-500">
                        Last verified {formatDisplayDateTime(partner.verifiedAt)}
                        {partner.verifiedBy ? ` by ${partner.verifiedBy.fullName}` : ''}
                      </p>
                    )}
                    {partner.verificationRemarks && (
                      <p className="rounded-lg border border-surface-border bg-surface-canvas px-3 py-1.5 text-xs text-charcoal-700">
                        <strong>Remarks:</strong> {partner.verificationRemarks}
                      </p>
                    )}
                  </div>

                  <Button size="sm" onClick={() => setReviewTarget(partner)}>
                    {partner.verificationStatus === 'PENDING' ? 'Review & Decide' : 'Update Status'}
                  </Button>
                </div>

                <div className="flex flex-wrap gap-1.5">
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
        isOpen={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title={`Partner Verification: ${reviewTarget?.organizationName ?? ''}`}
        description="Verification changes update public eligibility immediately and notify the partner operator."
      >
        <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="space-y-4">
          <Select
            label="Verification Decision"
            options={[
              { value: 'VERIFIED', label: 'Approve & Mark VERIFIED' },
              { value: 'PENDING', label: 'Keep / Return to PENDING' },
              { value: 'REJECTED', label: 'Reject Application (Remarks Required)' },
              { value: 'SUSPENDED', label: 'Suspend Partner (Remarks Required)' },
            ]}
            error={errors.verificationStatus?.message}
            {...register('verificationStatus')}
          />

          <Textarea
            label={
              selectedDecision === 'REJECTED' || selectedDecision === 'SUSPENDED'
                ? 'Verification Remarks (required)'
                : 'Verification Remarks (optional)'
            }
            rows={3}
            placeholder="Document site audit, authorisation verification ref, or reason for rejection/suspension"
            error={errors.verificationRemarks?.message}
            {...register('verificationRemarks')}
          />

          {(selectedDecision === 'REJECTED' || selectedDecision === 'SUSPENDED') && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                This partner will immediately be hidden from eligible citizen collection directories until re-verified.
              </span>
            </div>
          )}

          {verifyError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{verifyError}</span>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setReviewTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant={
                selectedDecision === 'REJECTED' || selectedDecision === 'SUSPENDED'
                  ? 'danger'
                  : 'primary'
              }
              size="sm"
              isLoading={isSubmitting}
            >
              {selectedDecision === 'VERIFIED' ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Confirm Verification
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4" />
                  Save Status Change
                </>
              )}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
