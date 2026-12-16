import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  BatteryCharging,
  CalendarClock,
  CheckCircle2,
  Clock,
  MapPin,
  PackageCheck,
  Phone,
  RefreshCw,
  ShieldAlert,
  Truck,
  User,
  XCircle,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import {
  formatDisplayDate,
  formatDisplayDateTime,
  REQUEST_STATUS_META,
  sortStatusHistoryChronological,
} from '../../components/citizen/requestUtils';
import {
  DisposalRecordModal,
  RejectRequestModal,
  SchedulePickupModal,
  type DisposalModalMode,
} from '../../components/recycler/RecyclerActionModals';
import {
  canPartnerProcessRequests,
  DISPOSAL_OUTCOME_META,
  formatVerificationNotice,
  getRecyclerAvailableActions,
  SCHEDULE_STATUS_META,
} from '../../components/recycler/recyclerUtils';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Skeleton,
  useToast,
} from '../../components/ui';
import { useAuth } from '../../context/useAuth';
import {
  ApiError,
  fetchRecyclerProfile,
  fetchRecyclerRequestById,
  updateRecyclerRequestStatus,
} from '../../lib/api';

export function RecyclerRequestDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { accessToken } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [isUpdating, setIsUpdating] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [disposalModalMode, setDisposalModalMode] = useState<DisposalModalMode | null>(null);

  const profileQuery = useQuery({
    queryKey: ['recycler-profile'],
    queryFn: () => fetchRecyclerProfile(accessToken!),
    enabled: Boolean(accessToken),
  });

  const requestQuery = useQuery({
    queryKey: ['recycler-request-detail', id],
    queryFn: () => fetchRecyclerRequestById(accessToken!, id!),
    enabled: Boolean(accessToken && id),
  });

  const partner = profileQuery.data?.partner;
  const request = requestQuery.data?.request;

  const canProcess = partner
    ? canPartnerProcessRequests(partner.verificationStatus, partner.isActive)
    : false;
  const verificationNotice = partner
    ? formatVerificationNotice(
        partner.verificationStatus,
        partner.isActive,
        partner.verificationRemarks,
      )
    : null;

  const sortedHistory = useMemo(
    () => (request ? sortStatusHistoryChronological(request.statusHistory) : []),
    [request],
  );

  const availableActions = useMemo(
    () =>
      request ? getRecyclerAvailableActions(request.status, request.collectionMode) : [],
    [request],
  );

  const handleTransition = async (
    status: 'UNDER_REVIEW' | 'ACCEPTED' | 'COLLECTED' | 'PROCESSING',
    remarks: string,
    successToast: string,
  ) => {
    if (!accessToken || !request || isUpdating) return;
    setIsUpdating(true);
    try {
      await updateRecyclerRequestStatus(accessToken, request.id, { status, remarks });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['recycler-request-detail', id] }),
        queryClient.invalidateQueries({ queryKey: ['recycler-requests'] }),
        queryClient.invalidateQueries({ queryKey: ['recycler-dashboard-requests'] }),
        queryClient.invalidateQueries({ queryKey: ['recycler-schedules'] }),
      ]);
      showToast(successToast, 'success');
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to update request status.';
      showToast(msg, 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  if (requestQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Card className="space-y-3">
          <Skeleton className="h-6 w-64" />
          <Skeleton className="h-28 w-full" />
        </Card>
      </div>
    );
  }

  if (requestQuery.error || !request) {
    return (
      <Card className="border-red-200 bg-red-50">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 text-red-700" />
            <div>
              <h3 className="text-sm font-semibold text-red-900">
                Unable to load disposal request
              </h3>
              <p className="mt-1 text-sm text-red-800">
                {requestQuery.error instanceof Error
                  ? requestQuery.error.message
                  : 'Request not found or belongs to another partner.'}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => void requestQuery.refetch()}>
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
            <Link to="/recycler/incoming">
              <Button variant="ghost" size="sm">
                Back to Requests
              </Button>
            </Link>
          </div>
        </div>
      </Card>
    );
  }

  const statusMeta = REQUEST_STATUS_META[request.status];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/recycler/incoming"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest-900 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Recycler Queues
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-mono text-2xl font-bold text-charcoal-900">
              {request.requestNumber}
            </h2>
            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
            <Badge tone="neutral">{request.collectionMode}</Badge>
          </div>
          <p className="text-xs text-charcoal-500">
            Submitted {formatDisplayDateTime(request.createdAt)} • Preferred date:{' '}
            {formatDisplayDate(request.preferredDate)}
          </p>
        </div>
      </div>

      {verificationNotice && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <p>{verificationNotice}</p>
        </div>
      )}

      {request.item.category.isBatteryCategory && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <BatteryCharging className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold">Separate Battery Disposal Pathway</p>
            <p className="mt-0.5">
              Handle lithium/power-bank items separately from general e-waste. Inspect for terminal taping, swelling, or leakage prior to transport.
            </p>
          </div>
        </div>
      )}

      {request.rejectionReason && (
        <Card className="border-red-200 bg-red-50">
          <p className="text-xs font-semibold uppercase tracking-wide text-red-800">
            Rejection Reason Recorded
          </p>
          <p className="mt-1 text-sm text-red-900">{request.rejectionReason}</p>
        </Card>
      )}

      {request.cancellationReason && (
        <Card className="border-surface-border bg-surface-canvas">
          <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-600">
            Cancelled by Citizen / Admin
          </p>
          <p className="mt-1 text-sm text-charcoal-800">{request.cancellationReason}</p>
        </Card>
      )}

      {availableActions.length > 0 && (
        <Card>
          <CardHeader
            title="Partner Actions"
            description="Only transitions permitted for the current status and collection mode are enabled."
          />
          <div className="flex flex-wrap gap-2.5">
            {availableActions.includes('START_REVIEW') && (
              <Button
                variant="outline"
                size="sm"
                disabled={!canProcess || isUpdating}
                isLoading={isUpdating}
                onClick={() =>
                  void handleTransition(
                    'UNDER_REVIEW',
                    'Marked under review by partner.',
                    'Request marked Under Review.',
                  )
                }
              >
                Start Review
              </Button>
            )}
            {availableActions.includes('ACCEPT') && (
              <Button
                size="sm"
                disabled={!canProcess || isUpdating}
                isLoading={isUpdating}
                onClick={() =>
                  void handleTransition(
                    'ACCEPTED',
                    'Request accepted by partner facility.',
                    'Request accepted.',
                  )
                }
              >
                <CheckCircle2 className="h-4 w-4" />
                Accept Request
              </Button>
            )}
            {availableActions.includes('REJECT') && (
              <Button
                variant="danger"
                size="sm"
                disabled={!canProcess || isUpdating}
                onClick={() => setRejectOpen(true)}
              >
                <XCircle className="h-4 w-4" />
                Reject with Reason
              </Button>
            )}
            {(availableActions.includes('SCHEDULE_PICKUP') ||
              availableActions.includes('RESCHEDULE_PICKUP')) && (
              <Button
                variant={availableActions.includes('RESCHEDULE_PICKUP') ? 'outline' : 'primary'}
                size="sm"
                disabled={!canProcess || isUpdating}
                onClick={() => setScheduleOpen(true)}
              >
                <CalendarClock className="h-4 w-4" />
                {availableActions.includes('RESCHEDULE_PICKUP')
                  ? 'Reschedule Pickup'
                  : 'Schedule Pickup'}
              </Button>
            )}
            {availableActions.includes('MARK_COLLECTED') && (
              <Button
                size="sm"
                disabled={!canProcess || isUpdating}
                isLoading={isUpdating}
                onClick={() =>
                  void handleTransition(
                    'COLLECTED',
                    'Item collected by partner field team.',
                    'Request marked Collected.',
                  )
                }
              >
                <Truck className="h-4 w-4" />
                Mark Collected
              </Button>
            )}
            {availableActions.includes('CONFIRM_HANDOVER') && (
              <Button
                size="sm"
                disabled={!canProcess || isUpdating}
                onClick={() => setDisposalModalMode('CONFIRM_HANDOVER')}
              >
                <PackageCheck className="h-4 w-4" />
                Confirm Physical Handover
              </Button>
            )}
            {availableActions.includes('START_PROCESSING') && (
              <Button
                variant="outline"
                size="sm"
                disabled={!canProcess || isUpdating}
                isLoading={isUpdating}
                onClick={() =>
                  void handleTransition(
                    'PROCESSING',
                    'E-waste processing and recovery started.',
                    'Moved to Processing.',
                  )
                }
              >
                <RefreshCw className="h-4 w-4" />
                Start Processing
              </Button>
            )}
            {availableActions.includes('UPDATE_DISPOSAL_RECORD') && (
              <Button
                variant="outline"
                size="sm"
                disabled={!canProcess || isUpdating}
                onClick={() => setDisposalModalMode('UPDATE_RECORD')}
              >
                Edit Disposal Record
              </Button>
            )}
            {availableActions.includes('MARK_COMPLETED') && (
              <Button
                size="sm"
                disabled={!canProcess || isUpdating}
                onClick={() => setDisposalModalMode('MARK_COMPLETED')}
              >
                <CheckCircle2 className="h-4 w-4" />
                Complete Disposal
              </Button>
            )}
          </div>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4">
          <CardHeader title="Registered E-Waste Item" />
          {request.item.imageUrl && (
            <img
              src={request.item.imageUrl}
              alt={request.item.itemName}
              className="h-52 w-full rounded-lg border border-surface-border object-cover"
            />
          )}
          <div className="space-y-2 text-sm text-charcoal-700">
            <p className="text-base font-semibold text-charcoal-900">{request.item.itemName}</p>
            <p>
              Category: <strong className="text-charcoal-900">{request.item.category.name}</strong>
            </p>
            <p>
              Condition: <strong className="text-charcoal-900">{request.item.condition}</strong> •
              Quantity: <strong className="text-charcoal-900">{request.item.quantity}</strong>
            </p>
            <p>{request.item.description}</p>
            <p className="flex items-start gap-1.5 text-xs text-charcoal-600">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest-900" />
              <span>Item area: {request.item.approxAddress}</span>
            </p>
            {request.userNotes && (
              <div className="rounded-lg border border-surface-border bg-surface-canvas p-3 text-xs">
                <span className="font-semibold text-charcoal-900">Citizen Notes: </span>
                {request.userNotes}
              </div>
            )}
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="space-y-3">
            <CardHeader
              title="Citizen & Coordination Info"
              description="Contact phone is shared only after request acceptance to protect citizen privacy."
            />
            <div className="space-y-2 text-sm text-charcoal-700">
              <p className="flex items-center gap-2">
                <User className="h-4 w-4 text-forest-900" />
                <span>
                  <strong className="text-charcoal-900">{request.citizen.fullName}</strong>
                  {request.citizen.city ? ` • ${request.citizen.city}` : ''}
                </span>
              </p>
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-forest-900" />
                <span>
                  {request.citizen.phone
                    ? request.citizen.phone
                    : 'Phone withheld until request is accepted'}
                </span>
              </p>
              {request.pickupAddress && (
                <p className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-forest-900" />
                  <span>
                    Pickup Address: <strong className="text-charcoal-900">{request.pickupAddress}</strong>
                  </span>
                </p>
              )}
              {request.latitude != null && request.longitude != null && (
                <p className="text-xs text-charcoal-500">
                  Pinned Coordinates: {request.latitude.toFixed(5)}, {request.longitude.toFixed(5)}
                </p>
              )}
            </div>
          </Card>

          {request.pickupSchedule && (
            <Card className="space-y-2">
              <CardHeader
                title="Assigned Pickup Schedule"
                action={
                  <Badge tone={SCHEDULE_STATUS_META[request.pickupSchedule.status].tone}>
                    {SCHEDULE_STATUS_META[request.pickupSchedule.status].label}
                  </Badge>
                }
              />
              <div className="space-y-1.5 text-sm text-charcoal-700">
                <p>
                  Date & Slot:{' '}
                  <strong className="text-charcoal-900">
                    {formatDisplayDate(request.pickupSchedule.scheduledDate)} (
                    {request.pickupSchedule.timeSlot})
                  </strong>
                </p>
                <p>
                  Collector: {request.pickupSchedule.collectorName} (
                  {request.pickupSchedule.collectorPhone})
                </p>
                {request.pickupSchedule.vehicleInfo && (
                  <p>Vehicle: {request.pickupSchedule.vehicleInfo}</p>
                )}
                {request.pickupSchedule.notes && (
                  <p className="text-xs text-charcoal-600">
                    Notes: {request.pickupSchedule.notes}
                  </p>
                )}
              </div>
            </Card>
          )}

          {request.disposalRecord && (
            <Card className="space-y-2">
              <CardHeader
                title="Disposal & Handover Record"
                action={
                  <Badge
                    tone={DISPOSAL_OUTCOME_META[request.disposalRecord.outcomeStatus].tone}
                  >
                    {DISPOSAL_OUTCOME_META[request.disposalRecord.outcomeStatus].label}
                  </Badge>
                }
              />
              <div className="space-y-1.5 text-sm text-charcoal-700">
                <p>
                  Confirmed Quantity:{' '}
                  <strong className="text-charcoal-900">
                    {request.disposalRecord.actualQuantity}
                  </strong>
                  {request.disposalRecord.weightKg != null
                    ? ` • Measured Weight: ${request.disposalRecord.weightKg} kg`
                    : ''}
                </p>
                <p>
                  Handover Confirmed:{' '}
                  {formatDisplayDateTime(request.disposalRecord.handoverConfirmedAt)}
                </p>
                {request.disposalRecord.processingMethod && (
                  <p>Method: {request.disposalRecord.processingMethod}</p>
                )}
                {request.disposalRecord.referenceCode && (
                  <p>Manifest / Batch Ref: {request.disposalRecord.referenceCode}</p>
                )}
                {request.disposalRecord.processingNotes && (
                  <p className="text-xs text-charcoal-600">
                    Notes: {request.disposalRecord.processingNotes}
                  </p>
                )}
              </div>
            </Card>
          )}
        </div>
      </div>

      <Card>
        <CardHeader
          title="Status History Timeline"
          description="Chronological audit log persisted in PostgreSQL."
        />
        <ol className="space-y-4">
          {sortedHistory.map((entry, idx) => {
            const entryMeta = REQUEST_STATUS_META[entry.toStatus];
            return (
              <li
                key={entry.id}
                className="relative flex gap-3 border-l-2 border-surface-border pl-4"
              >
                <span className="mt-1 flex h-2.5 w-2.5 shrink-0 rounded-full bg-forest-900" />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={entryMeta.tone}>{entryMeta.label}</Badge>
                    <span className="text-xs font-medium text-charcoal-700">
                      by {entry.actorName} ({entry.actorRole})
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-charcoal-500">
                      <Clock className="h-3 w-3" />
                      {formatDisplayDateTime(entry.createdAt)}
                    </span>
                  </div>
                  {entry.remarks && <p className="text-sm text-charcoal-700">{entry.remarks}</p>}
                </div>
                {idx === sortedHistory.length - 1 && (
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-forest-900">
                    Latest
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </Card>

      <RejectRequestModal
        request={request}
        isOpen={rejectOpen}
        onClose={() => setRejectOpen(false)}
      />
      <SchedulePickupModal
        request={request}
        isOpen={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
      />
      <DisposalRecordModal
        request={request}
        mode={disposalModalMode ?? 'CONFIRM_HANDOVER'}
        isOpen={disposalModalMode !== null}
        onClose={() => setDisposalModalMode(null)}
      />
    </div>
  );
}
