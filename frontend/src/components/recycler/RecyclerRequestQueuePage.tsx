import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  BatteryCharging,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  RefreshCw,
  Search,
  ShieldAlert,
  Truck,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDisplayDate, REQUEST_STATUS_META } from '../citizen/requestUtils';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  Skeleton,
  useToast,
} from '../ui';
import { useAuth } from '../../context/useAuth';
import {
  ApiError,
  fetchRecyclerProfile,
  fetchRecyclerRequests,
  updateRecyclerRequestStatus,
} from '../../lib/api';
import type {
  CollectionMode,
  RecyclerDisposalRequest,
  RequestStatus,
} from '../../types/request';
import {
  DisposalRecordModal,
  RejectRequestModal,
  SchedulePickupModal,
  type DisposalModalMode,
} from './RecyclerActionModals';
import {
  canPartnerProcessRequests,
  DISPOSAL_OUTCOME_META,
  formatVerificationNotice,
  getRecyclerAvailableActions,
} from './recyclerUtils';

export type RecyclerQueueMode = 'incoming' | 'accepted' | 'collection' | 'processing';

const QUEUE_CONFIG: Record<
  RecyclerQueueMode,
  {
    title: string;
    subtitle: string;
    defaultStatus: RequestStatus | '';
    statusPills: Array<{ value: RequestStatus | ''; label: string }>;
    emptyTitle: string;
    emptyDescription: string;
  }
> = {
  incoming: {
    title: 'Incoming Disposal Requests',
    subtitle: 'Review newly submitted citizen disposal requests, accept eligible items, or reject with reasons.',
    defaultStatus: 'SUBMITTED',
    statusPills: [
      { value: 'SUBMITTED', label: 'Submitted' },
      { value: 'UNDER_REVIEW', label: 'Under Review' },
      { value: '', label: 'All Assigned' },
    ],
    emptyTitle: 'No matching incoming requests',
    emptyDescription: 'New disposal requests routed to your facility will appear in this queue.',
  },
  accepted: {
    title: 'Accepted Requests',
    subtitle: 'Schedule doorstep pickups for PICKUP requests or prepare drop-off handovers.',
    defaultStatus: 'ACCEPTED',
    statusPills: [
      { value: 'ACCEPTED', label: 'Accepted' },
      { value: 'PICKUP_SCHEDULED', label: 'Pickup Scheduled' },
      { value: '', label: 'All Assigned' },
    ],
    emptyTitle: 'No accepted requests awaiting scheduling',
    emptyDescription: 'Requests accepted from your incoming queue appear here for scheduling or drop-off.',
  },
  collection: {
    title: 'Collection & Handover Management',
    subtitle: 'Mark scheduled pickups as collected and confirm physical handover receipt with initial disposal details.',
    defaultStatus: 'PICKUP_SCHEDULED',
    statusPills: [
      { value: 'PICKUP_SCHEDULED', label: 'Pickup Scheduled' },
      { value: 'COLLECTED', label: 'Collected' },
      { value: 'ACCEPTED', label: 'Accepted (Drop-off Ready)' },
      { value: '', label: 'All Assigned' },
    ],
    emptyTitle: 'No items currently awaiting collection or handover',
    emptyDescription: 'Scheduled pickups and drop-offs ready for physical receipt confirmation appear here.',
  },
  processing: {
    title: 'Processing Updates & Handover Records',
    subtitle: 'Log dismantling or recovery notes and mark confirmed e-waste batches completed.',
    defaultStatus: 'RECEIVED',
    statusPills: [
      { value: 'RECEIVED', label: 'Handover Confirmed' },
      { value: 'PROCESSING', label: 'In Processing' },
      { value: 'COMPLETED', label: 'Completed' },
      { value: '', label: 'All Assigned' },
    ],
    emptyTitle: 'No items in facility processing',
    emptyDescription: 'Confirmed handovers ready for dismantling, recovery logs, or completion appear here.',
  },
};

export function RecyclerRequestQueuePage({ mode }: { mode: RecyclerQueueMode }) {
  const cfg = QUEUE_CONFIG[mode];
  const { accessToken } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<RequestStatus | ''>(cfg.defaultStatus);
  const [collectionModeFilter, setCollectionModeFilter] = useState<CollectionMode | ''>('');
  const [searchInput, setSearchInput] = useState('');
  const [page, setPage] = useState(1);
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null);

  const [rejectTarget, setRejectTarget] = useState<RecyclerDisposalRequest | null>(null);
  const [scheduleTarget, setScheduleTarget] = useState<RecyclerDisposalRequest | null>(null);
  const [disposalModalState, setDisposalModalState] = useState<{
    request: RecyclerDisposalRequest | null;
    mode: DisposalModalMode;
  }>({ request: null, mode: 'CONFIRM_HANDOVER' });

  const profileQuery = useQuery({
    queryKey: ['recycler-profile'],
    queryFn: () => fetchRecyclerProfile(accessToken!),
    enabled: Boolean(accessToken),
  });

  const requestsQuery = useQuery({
    queryKey: [
      'recycler-requests',
      mode,
      page,
      statusFilter,
      collectionModeFilter,
      searchInput.trim(),
    ],
    queryFn: () =>
      fetchRecyclerRequests(accessToken!, {
        page,
        limit: 12,
        status: statusFilter || undefined,
        collectionMode: collectionModeFilter || undefined,
        search: searchInput.trim() || undefined,
      }),
    enabled: Boolean(accessToken),
  });

  const partner = profileQuery.data?.partner;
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

  const requests = requestsQuery.data?.requests ?? [];
  const pagination = requestsQuery.data?.pagination;

  const handleQuickTransition = async (
    req: RecyclerDisposalRequest,
    nextStatus: 'UNDER_REVIEW' | 'ACCEPTED' | 'COLLECTED' | 'PROCESSING',
    remarks: string,
    successToast: string,
  ) => {
    if (!accessToken || busyRequestId) return;
    setBusyRequestId(req.id);
    try {
      await updateRecyclerRequestStatus(accessToken, req.id, {
        status: nextStatus,
        remarks,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['recycler-requests'] }),
        queryClient.invalidateQueries({ queryKey: ['recycler-dashboard-requests'] }),
        queryClient.invalidateQueries({ queryKey: ['recycler-request-detail', req.id] }),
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
      setBusyRequestId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-charcoal-900">{cfg.title}</h2>
        <p className="mt-1 text-sm text-charcoal-600">{cfg.subtitle}</p>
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

      <Card className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {cfg.statusPills.map((pill) => {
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
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <div className="md:col-span-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-charcoal-400" />
              <Input
                aria-label="Search requests"
                placeholder="Search by request number, item name, or citizen..."
                className="pl-9"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>
          <Select
            aria-label="Filter by collection mode"
            value={collectionModeFilter}
            onChange={(e) => {
              setCollectionModeFilter(e.target.value as CollectionMode | '');
              setPage(1);
            }}
            options={[
              { value: '', label: 'All Collection Modes' },
              { value: 'PICKUP', label: 'Doorstep Pickup' },
              { value: 'DROPOFF', label: 'Facility Drop-off' },
            ]}
          />
        </div>
      </Card>

      {requestsQuery.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <Card key={idx}>
              <Skeleton className="h-5 w-48" />
              <Skeleton className="mt-2 h-14 w-full" />
            </Card>
          ))}
        </div>
      ) : requestsQuery.error ? (
        <Card className="border-red-200 bg-red-50">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 text-red-700" />
              <div>
                <h3 className="text-sm font-semibold text-red-900">
                  Failed to load recycler requests
                </h3>
                <p className="mt-1 text-sm text-red-800">
                  {requestsQuery.error instanceof Error
                    ? requestsQuery.error.message
                    : 'Please try again.'}
                </p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => void requestsQuery.refetch()}>
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </div>
        </Card>
      ) : requests.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ClipboardList className="h-6 w-6" />}
            title={cfg.emptyTitle}
            description={cfg.emptyDescription}
            action={
              statusFilter || collectionModeFilter || searchInput ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setStatusFilter('');
                    setCollectionModeFilter('');
                    setSearchInput('');
                    setPage(1);
                  }}
                >
                  Clear Filters
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {requests.map((req) => {
            const meta = REQUEST_STATUS_META[req.status];
            const actions = getRecyclerAvailableActions(req.status, req.collectionMode);
            const rowBusy = busyRequestId === req.id;

            return (
              <Card key={req.id} className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/recycler/requests/${req.id}`}
                        className="font-mono text-sm font-bold text-forest-900 hover:underline"
                      >
                        {req.requestNumber}
                      </Link>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                      <Badge tone="neutral">{req.collectionMode}</Badge>
                      {req.item.category.isBatteryCategory && (
                        <Badge tone="warning">
                          <BatteryCharging className="mr-1 inline h-3 w-3" />
                          Battery Pathway
                        </Badge>
                      )}
                    </div>
                    <p className="text-base font-semibold text-charcoal-900">
                      {req.item.itemName}{' '}
                      <span className="text-sm font-normal text-charcoal-600">
                        ({req.item.category.name} • Qty {req.item.quantity})
                      </span>
                    </p>
                    <p className="text-xs text-charcoal-600">
                      Citizen: <strong>{req.citizen.fullName}</strong>
                      {req.citizen.city ? ` (${req.citizen.city})` : ''}
                      {req.citizen.phone ? ` • ${req.citizen.phone}` : ''} • Preferred{' '}
                      {formatDisplayDate(req.preferredDate)}
                    </p>
                    {req.pickupAddress && (
                      <p className="text-xs text-charcoal-500">
                        Pickup Location: {req.pickupAddress}
                      </p>
                    )}
                    {req.disposalRecord && (
                      <p className="text-xs text-forest-900">
                        Disposal Record: {DISPOSAL_OUTCOME_META[req.disposalRecord.outcomeStatus].label}{' '}
                        • Qty {req.disposalRecord.actualQuantity}
                        {req.disposalRecord.weightKg != null
                          ? ` • ${req.disposalRecord.weightKg} kg`
                          : ''}
                        {req.disposalRecord.referenceCode
                          ? ` • Ref ${req.disposalRecord.referenceCode}`
                          : ''}
                      </p>
                    )}
                  </div>

                  <Link to={`/recycler/requests/${req.id}`}>
                    <Button variant="ghost" size="sm">
                      Details <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>

                {actions.length > 0 && (
                  <div className="flex flex-wrap gap-2 border-t border-surface-border pt-3">
                    {actions.includes('START_REVIEW') && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!canProcess || rowBusy}
                        isLoading={rowBusy}
                        onClick={() =>
                          void handleQuickTransition(
                            req,
                            'UNDER_REVIEW',
                            'Marked under review by partner coordinator.',
                            `Request ${req.requestNumber} moved to Under Review.`,
                          )
                        }
                      >
                        Start Review
                      </Button>
                    )}
                    {actions.includes('ACCEPT') && (
                      <Button
                        size="sm"
                        disabled={!canProcess || rowBusy}
                        isLoading={rowBusy}
                        onClick={() =>
                          void handleQuickTransition(
                            req,
                            'ACCEPTED',
                            'Request accepted by partner facility.',
                            `Request ${req.requestNumber} accepted.`,
                          )
                        }
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Accept Request
                      </Button>
                    )}
                    {actions.includes('REJECT') && (
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={!canProcess || rowBusy}
                        onClick={() => setRejectTarget(req)}
                      >
                        <XCircle className="h-4 w-4" />
                        Reject
                      </Button>
                    )}
                    {(actions.includes('SCHEDULE_PICKUP') ||
                      actions.includes('RESCHEDULE_PICKUP')) && (
                      <Button
                        size="sm"
                        variant={actions.includes('RESCHEDULE_PICKUP') ? 'outline' : 'primary'}
                        disabled={!canProcess || rowBusy}
                        onClick={() => setScheduleTarget(req)}
                      >
                        <CalendarClock className="h-4 w-4" />
                        {actions.includes('RESCHEDULE_PICKUP')
                          ? 'Reschedule Pickup'
                          : 'Schedule Pickup'}
                      </Button>
                    )}
                    {actions.includes('MARK_COLLECTED') && (
                      <Button
                        size="sm"
                        disabled={!canProcess || rowBusy}
                        isLoading={rowBusy}
                        onClick={() =>
                          void handleQuickTransition(
                            req,
                            'COLLECTED',
                            'E-waste item physically collected from citizen pickup location.',
                            `Request ${req.requestNumber} marked Collected.`,
                          )
                        }
                      >
                        <Truck className="h-4 w-4" />
                        Mark Collected
                      </Button>
                    )}
                    {actions.includes('CONFIRM_HANDOVER') && (
                      <Button
                        size="sm"
                        disabled={!canProcess || rowBusy}
                        onClick={() =>
                          setDisposalModalState({ request: req, mode: 'CONFIRM_HANDOVER' })
                        }
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Confirm Handover
                      </Button>
                    )}
                    {actions.includes('START_PROCESSING') && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!canProcess || rowBusy}
                        isLoading={rowBusy}
                        onClick={() =>
                          void handleQuickTransition(
                            req,
                            'PROCESSING',
                            'Processing and component segregation started at facility.',
                            `Request ${req.requestNumber} moved to Processing.`,
                          )
                        }
                      >
                        <RefreshCw className="h-4 w-4" />
                        Start Processing
                      </Button>
                    )}
                    {actions.includes('UPDATE_DISPOSAL_RECORD') && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!canProcess || rowBusy}
                        onClick={() =>
                          setDisposalModalState({ request: req, mode: 'UPDATE_RECORD' })
                        }
                      >
                        Update Processing Log
                      </Button>
                    )}
                    {actions.includes('MARK_COMPLETED') && (
                      <Button
                        size="sm"
                        disabled={!canProcess || rowBusy}
                        onClick={() =>
                          setDisposalModalState({ request: req, mode: 'MARK_COMPLETED' })
                        }
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Complete Disposal
                      </Button>
                    )}
                  </div>
                )}
              </Card>
            );
          })}

          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-sm text-charcoal-600">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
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

      <RejectRequestModal
        request={rejectTarget}
        isOpen={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
      />
      <SchedulePickupModal
        request={scheduleTarget}
        isOpen={Boolean(scheduleTarget)}
        onClose={() => setScheduleTarget(null)}
      />
      <DisposalRecordModal
        request={disposalModalState.request}
        mode={disposalModalState.mode}
        isOpen={Boolean(disposalModalState.request)}
        onClose={() => setDisposalModalState({ request: null, mode: 'CONFIRM_HANDOVER' })}
      />
    </div>
  );
}
