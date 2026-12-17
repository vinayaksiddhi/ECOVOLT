import { useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  BatteryCharging,
  Building2,
  Clock,
  MapPin,
  RefreshCw,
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
  DISPOSAL_OUTCOME_META,
  SCHEDULE_STATUS_META,
} from '../../components/recycler/recyclerUtils';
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

export function AdminRequestDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { accessToken } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const cancelLockRef = useRef(false);

  const requestQuery = useQuery({
    queryKey: ['admin-request-detail', id],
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
      await cancelDisposalRequest(
        accessToken,
        request.id,
        cancelReason.trim() || 'Cancelled by administrator.',
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-request-detail', id] }),
        queryClient.invalidateQueries({ queryKey: ['admin-requests'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-analytics'] }),
      ]);
      setCancelOpen(false);
      setCancelReason('');
      showToast(`Request ${request.requestNumber} cancelled by administrator.`, 'info');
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
              <h3 className="text-sm font-semibold text-red-900">Unable to load request details</h3>
              <p className="mt-1 text-sm text-red-800">
                {requestQuery.error instanceof Error
                  ? requestQuery.error.message
                  : 'Request not found.'}
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => void requestQuery.refetch()}>
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      </Card>
    );
  }

  const meta = REQUEST_STATUS_META[request.status];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/admin/requests"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest-900 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to All Requests
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-mono text-2xl font-bold text-charcoal-900">
              {request.requestNumber}
            </h2>
            <Badge tone={meta.tone}>{meta.label}</Badge>
            <Badge tone="neutral">{request.collectionMode}</Badge>
            {request.partner.isDemo && <Badge tone="info">Demo Partner</Badge>}
          </div>
          <p className="text-xs text-charcoal-500">
            Created {formatDisplayDateTime(request.createdAt)} • Preferred{' '}
            {formatDisplayDate(request.preferredDate)}
          </p>
        </div>

        {canCancel && (
          <Button variant="danger" size="sm" onClick={() => setCancelOpen(true)}>
            <XCircle className="h-4 w-4" />
            Admin Cancel Request
          </Button>
        )}
      </div>

      {request.item.category.isBatteryCategory && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <BatteryCharging className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <p>
            <strong>Separate Battery Disposal Pathway:</strong> Tracked under dedicated battery safety handling rules.
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-3">
          <CardHeader title="E-Waste Item" />
          {request.item.imageUrl && (
            <img
              src={request.item.imageUrl}
              alt={request.item.itemName}
              className="h-48 w-full rounded-lg border border-surface-border object-cover"
            />
          )}
          <div className="space-y-1.5 text-sm text-charcoal-700">
            <p className="text-base font-semibold text-charcoal-900">{request.item.itemName}</p>
            <p>
              Category: <strong>{request.item.category.name}</strong> • Condition:{' '}
              <strong>{request.item.condition}</strong> • Qty: <strong>{request.item.quantity}</strong>
            </p>
            <p>{request.item.description}</p>
            <p className="flex items-start gap-1.5 text-xs text-charcoal-500">
              <MapPin className="mt-0.5 h-3.5 w-3.5 text-forest-900" />
              {request.pickupAddress ?? request.item.approxAddress}
            </p>
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="space-y-2">
            <CardHeader title="Assigned Partner" />
            <div className="space-y-1 text-sm text-charcoal-700">
              <p className="flex items-center gap-2 font-semibold text-charcoal-900">
                <Building2 className="h-4 w-4 text-forest-900" />
                {request.partner.organizationName}
              </p>
              <p className="text-xs text-charcoal-600">
                {request.partner.address}, {request.partner.city}, {request.partner.state}
              </p>
              <p className="text-xs text-charcoal-600">
                {request.partner.email} • {request.partner.phone}
              </p>
            </div>
          </Card>

          {request.pickupSchedule && (
            <Card className="space-y-2">
              <CardHeader
                title="Pickup Schedule"
                action={
                  <Badge tone={SCHEDULE_STATUS_META[request.pickupSchedule.status].tone}>
                    {SCHEDULE_STATUS_META[request.pickupSchedule.status].label}
                  </Badge>
                }
              />
              <p className="text-sm text-charcoal-700">
                {formatDisplayDate(request.pickupSchedule.scheduledDate)} •{' '}
                {request.pickupSchedule.timeSlot}
              </p>
              <p className="text-xs text-charcoal-600">
                Collector: {request.pickupSchedule.collectorName} (
                {request.pickupSchedule.collectorPhone})
              </p>
            </Card>
          )}

          {request.disposalRecord && (
            <Card className="space-y-2">
              <CardHeader
                title="Disposal Record Audit"
                action={
                  <Badge
                    tone={DISPOSAL_OUTCOME_META[request.disposalRecord.outcomeStatus].tone}
                  >
                    {DISPOSAL_OUTCOME_META[request.disposalRecord.outcomeStatus].label}
                  </Badge>
                }
              />
              <p className="text-sm text-charcoal-700">
                Qty: <strong>{request.disposalRecord.actualQuantity}</strong>
                {request.disposalRecord.weightKg != null
                  ? ` • Weight: ${request.disposalRecord.weightKg} kg`
                  : ''}
                {request.disposalRecord.referenceCode
                  ? ` • Ref: ${request.disposalRecord.referenceCode}`
                  : ''}
              </p>
              <p className="text-xs text-charcoal-500">
                {request.disposalRecord.isVerifiedData
                  ? 'Verified partner disposal data'
                  : 'Demo seeded record'}
              </p>
            </Card>
          )}
        </div>
      </div>

      <Card>
        <CardHeader title="Full StatusHistory Audit Log" />
        <ol className="space-y-4">
          {sortedHistory.map((entry) => {
            const entryMeta = REQUEST_STATUS_META[entry.toStatus];
            return (
              <li
                key={entry.id}
                className="flex gap-3 border-l-2 border-surface-border pl-4"
              >
                <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-forest-900" />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={entryMeta.tone}>{entryMeta.label}</Badge>
                    <span className="text-xs font-medium text-charcoal-700">
                      {entry.actorName} ({entry.actorRole})
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-charcoal-500">
                      <Clock className="h-3 w-3" />
                      {formatDisplayDateTime(entry.createdAt)}
                    </span>
                  </div>
                  {entry.remarks && <p className="text-sm text-charcoal-700">{entry.remarks}</p>}
                </div>
              </li>
            );
          })}
        </ol>
      </Card>

      <Modal
        isOpen={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title={`Admin Cancel ${request.requestNumber}`}
        description="Cancelling records an audit entry and notifies the citizen."
      >
        <div className="space-y-4">
          <Textarea
            label="Cancellation Reason"
            rows={3}
            placeholder="Administrative reason for cancelling this request"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
          />
          {cancelError && (
            <p className="text-xs text-red-700" role="alert">
              {cancelError}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setCancelOpen(false)}>
              Keep Request
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={isCancelling}
              onClick={() => void handleConfirmCancel()}
            >
              Confirm Cancellation
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
