import { useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  BatteryCharging,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  MapPin,
  PackageCheck,
  Phone,
  RefreshCw,
  Truck,
  XCircle,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import {
  formatDisplayDate,
  formatDisplayDateTime,
  isRequestCancellable,
  REQUEST_STATUS_META,
  sortStatusHistoryChronological,
} from '../../components/citizen/requestUtils';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Modal,
  Skeleton,
  Textarea,
  useToast,
} from '../../components/ui';
import { useAuth } from '../../context/useAuth';
import { cancelDisposalRequest, fetchRequestById } from '../../lib/api';

export function RequestDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { accessToken } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const cancelLockRef = useRef(false);

  const requestQuery = useQuery({
    queryKey: ['request-detail', id],
    queryFn: () => fetchRequestById(accessToken!, id!),
    enabled: Boolean(accessToken && id),
  });

  const request = requestQuery.data?.request;

  const sortedHistory = useMemo(
    () => (request ? sortStatusHistoryChronological(request.statusHistory) : []),
    [request],
  );

  const canCancel = request ? isRequestCancellable(request.status) : false;

  const handleConfirmCancel = async () => {
    if (!accessToken || !request || cancelLockRef.current || isCancelling) return;
    setCancelError(null);
    cancelLockRef.current = true;
    setIsCancelling(true);

    try {
      await cancelDisposalRequest(accessToken, request.id, cancelReason);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['request-detail', id] }),
        queryClient.invalidateQueries({ queryKey: ['my-requests'] }),
        queryClient.invalidateQueries({ queryKey: ['citizen-dashboard-requests'] }),
      ]);
      setCancelModalOpen(false);
      setCancelReason('');
      showToast(`Request ${request.requestNumber} has been cancelled.`, 'info');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to cancel request.';
      setCancelError(msg);
      showToast(msg, 'error');
    } finally {
      cancelLockRef.current = false;
      setIsCancelling(false);
    }
  };

  if (requestQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-44" />
        <Card className="space-y-3">
          <Skeleton className="h-6 w-64" />
          <Skeleton className="h-24 w-full" />
        </Card>
      </div>
    );
  }

  if (requestQuery.isError || !request) {
    return (
      <div className="space-y-4">
        <Link
          to="/dashboard/requests"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-forest-900 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to My Requests
        </Link>
        <Card className="border-red-200 bg-red-50">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
              <div>
                <h1 className="text-base font-semibold text-red-950">
                  Unable to load disposal request
                </h1>
                <p className="mt-1 text-xs text-red-800">
                  {requestQuery.error instanceof Error
                    ? requestQuery.error.message
                    : 'Request was not found or you do not have permission to view it.'}
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void requestQuery.refetch()}
              isLoading={requestQuery.isRefetching}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const statusMeta = REQUEST_STATUS_META[request.status];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Link
            to="/dashboard/requests"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-forest-900 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to My Requests
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-charcoal-900">{request.requestNumber}</h1>
            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
          </div>
          <p className="mt-1 text-xs text-charcoal-500">
            Submitted on {formatDisplayDateTime(request.createdAt)} • Preferred date:{' '}
            {formatDisplayDate(request.preferredDate)}
          </p>
        </div>

        {canCancel && (
          <Button
            variant="danger"
            onClick={() => {
              setCancelError(null);
              setCancelModalOpen(true);
            }}
          >
            <XCircle className="h-4 w-4" />
            Cancel Request
          </Button>
        )}
      </div>

      {request.status === 'REJECTED' && (
        <Card className="border-red-200 bg-red-50">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
            <div>
              <h2 className="text-sm font-semibold text-red-950">Request Rejected by Recycler</h2>
              <p className="mt-1 text-sm text-red-900">
                {request.rejectionReason || 'No specific rejection reason recorded.'}
              </p>
            </div>
          </div>
        </Card>
      )}

      {request.status === 'CANCELLED' && (
        <Card className="border-slate-200 bg-slate-50">
          <div className="flex items-start gap-3">
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-slate-600" />
            <div>
              <h2 className="text-sm font-semibold text-charcoal-900">Request Cancelled</h2>
              <p className="mt-1 text-sm text-charcoal-700">
                {request.cancellationReason || 'Cancelled before collection.'}
              </p>
            </div>
          </div>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Item & Category */}
        <Card>
          <CardHeader title="E-Waste Item Details" />
          <div className="space-y-3 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-semibold text-charcoal-900">
                {request.item.itemName}
              </span>
              <Badge tone={request.item.category.isBatteryCategory ? 'danger' : 'forest'}>
                {request.item.category.isBatteryCategory && (
                  <BatteryCharging className="mr-1 h-3 w-3" />
                )}
                {request.item.category.name}
              </Badge>
            </div>

            <div className="grid gap-2 text-xs text-charcoal-700 sm:grid-cols-2">
              <p>
                <strong>Quantity:</strong> {request.item.quantity}
              </p>
              <p>
                <strong>Condition:</strong> {request.item.condition}
              </p>
            </div>

            <p className="text-xs leading-relaxed text-charcoal-700">
              <strong>Description:</strong> {request.item.description}
            </p>

            {request.item.imageUrl && (
              <div className="pt-2">
                <p className="mb-1.5 text-xs font-semibold text-charcoal-700">Uploaded Photo</p>
                <img
                  src={request.item.imageUrl}
                  alt={request.item.itemName}
                  className="h-32 w-32 rounded-lg border border-surface-border object-cover"
                />
              </div>
            )}
          </div>
        </Card>

        {/* Recycler & Collection Info */}
        <Card>
          <CardHeader title="Recycler & Collection Details" />
          <div className="space-y-3 text-xs text-charcoal-700">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-semibold text-charcoal-900">
                {request.partner.organizationName}
              </span>
              {request.partner.isDemo && <Badge tone="info">Demo Partner</Badge>}
            </div>

            <p className="flex items-start gap-1.5">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-charcoal-500" />
              <span>
                {request.partner.address}, {request.partner.city}, {request.partner.state}{' '}
                {request.partner.postalCode}
              </span>
            </p>

            <p className="flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 shrink-0 text-charcoal-500" />
              <span>
                {request.partner.phone} • {request.partner.email}
              </span>
            </p>

            <div className="rounded-lg border border-surface-border bg-surface-canvas p-3 space-y-1.5">
              <p className="flex items-center gap-1.5 font-semibold text-charcoal-900">
                {request.collectionMode === 'PICKUP' ? (
                  <Truck className="h-3.5 w-3.5" />
                ) : (
                  <Building2 className="h-3.5 w-3.5" />
                )}
                Mode: {request.collectionMode === 'PICKUP' ? 'Doorstep Pickup' : 'Facility Drop-off'}
              </p>
              <p>
                <strong>Preferred Date:</strong> {formatDisplayDate(request.preferredDate)}
              </p>
              <p>
                <strong>
                  {request.collectionMode === 'PICKUP' ? 'Pickup Address:' : 'Item Locality:'}
                </strong>{' '}
                {request.collectionMode === 'PICKUP'
                  ? request.pickupAddress ?? request.item.approxAddress
                  : request.item.approxAddress}
              </p>
              {request.userNotes && (
                <p>
                  <strong>Your Notes:</strong> {request.userNotes}
                </p>
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* Scheduled Pickup if present */}
      {request.pickupSchedule && (
        <Card className="border-forest-100">
          <CardHeader
            title="Scheduled Pickup Details"
            action={<Badge tone="forest">{request.pickupSchedule.status}</Badge>}
          />
          <div className="grid gap-3 text-xs text-charcoal-700 sm:grid-cols-3">
            <p className="flex items-center gap-1.5">
              <CalendarClock className="h-4 w-4 text-forest-900" />
              <span>
                <strong>Date &amp; Slot:</strong>{' '}
                {formatDisplayDate(request.pickupSchedule.scheduledDate)} (
                {request.pickupSchedule.timeSlot})
              </span>
            </p>
            <p>
              <strong>Collector:</strong> {request.pickupSchedule.collectorName} (
              {request.pickupSchedule.collectorPhone})
            </p>
            {request.pickupSchedule.vehicleInfo && (
              <p>
                <strong>Vehicle:</strong> {request.pickupSchedule.vehicleInfo}
              </p>
            )}
            {request.pickupSchedule.notes && (
              <p className="sm:col-span-3">
                <strong>Schedule Notes:</strong> {request.pickupSchedule.notes}
              </p>
            )}
          </div>
        </Card>
      )}

      {/* Handover / Disposal Record if present */}
      {request.disposalRecord && (
        <Card className="border-emerald-200">
          <CardHeader
            title="Handover & Processing Record"
            action={
              <Badge tone="success">
                <PackageCheck className="mr-1 h-3.5 w-3.5" />
                {request.disposalRecord.outcomeStatus}
              </Badge>
            }
          />
          <div className="grid gap-3 text-xs text-charcoal-700 sm:grid-cols-3">
            <p>
              <strong>Handover Confirmed:</strong>{' '}
              {formatDisplayDateTime(request.disposalRecord.handoverConfirmedAt)}
            </p>
            <p>
              <strong>Actual Quantity:</strong> {request.disposalRecord.actualQuantity}
            </p>
            {request.disposalRecord.weightKg !== null && (
              <p>
                <strong>Measured Weight:</strong> {request.disposalRecord.weightKg} kg
              </p>
            )}
            {request.disposalRecord.processingMethod && (
              <p className="sm:col-span-3">
                <strong>Processing Method:</strong> {request.disposalRecord.processingMethod}
              </p>
            )}
            {request.disposalRecord.processingNotes && (
              <p className="sm:col-span-3">
                <strong>Notes:</strong> {request.disposalRecord.processingNotes}
              </p>
            )}
          </div>
        </Card>
      )}

      {/* Chronological Status History Timeline */}
      <Card>
        <CardHeader
          title="Status History Timeline"
          description="Chronological audit trail recorded in PostgreSQL."
        />
        {sortedHistory.length === 0 ? (
          <p className="text-sm text-charcoal-500">No status history entries recorded yet.</p>
        ) : (
          <ol className="relative space-y-6 border-l-2 border-surface-border pl-6">
            {sortedHistory.map((entry) => {
              const entryMeta = REQUEST_STATUS_META[entry.toStatus];
              const isTerminal =
                entry.toStatus === 'COMPLETED' ||
                entry.toStatus === 'CANCELLED' ||
                entry.toStatus === 'REJECTED';
              return (
                <li key={entry.id} className="relative">
                  <span
                    className={`absolute -left-[33px] flex h-4 w-4 items-center justify-center rounded-full border-2 border-white ${
                      isTerminal ? 'bg-emerald-600' : 'bg-forest-900'
                    }`}
                    aria-hidden="true"
                  >
                    {entry.toStatus === 'COMPLETED' ? (
                      <CheckCircle2 className="h-2.5 w-2.5 text-white" />
                    ) : (
                      <Clock className="h-2.5 w-2.5 text-white" />
                    )}
                  </span>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={entryMeta.tone}>{entryMeta.label}</Badge>
                      <span className="text-xs font-medium text-charcoal-700">
                        by {entry.actorName} ({entry.actorRole})
                      </span>
                    </div>
                    <time className="text-xs text-charcoal-500">
                      {formatDisplayDateTime(entry.createdAt)}
                    </time>
                  </div>
                  {entry.remarks && (
                    <p className="mt-1.5 text-xs leading-relaxed text-charcoal-700">
                      {entry.remarks}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </Card>

      {/* Cancel Request Confirmation Modal */}
      <Modal
        isOpen={cancelModalOpen}
        onClose={() => {
          if (!isCancelling) setCancelModalOpen(false);
        }}
        title={`Cancel ${request.requestNumber}?`}
        description="This action cannot be undone. Cancelling notifies the selected recycler and releases your item."
        size="sm"
      >
        <div className="space-y-4">
          {cancelError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900"
            >
              {cancelError}
            </div>
          )}

          <Textarea
            label="Reason for Cancellation (Optional)"
            rows={3}
            placeholder="e.g., No longer disposing of this device, or rescheduling later..."
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            disabled={isCancelling}
          />

          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setCancelModalOpen(false)}
              disabled={isCancelling}
            >
              Keep Request
            </Button>
            <Button
              variant="danger"
              onClick={() => void handleConfirmCancel()}
              isLoading={isCancelling}
            >
              Confirm Cancellation
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
