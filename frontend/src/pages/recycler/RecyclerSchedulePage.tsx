import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Phone,
  RefreshCw,
  Truck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDisplayDate, REQUEST_STATUS_META } from '../../components/citizen/requestUtils';
import { SchedulePickupModal } from '../../components/recycler/RecyclerActionModals';
import {
  canPartnerProcessRequests,
  SCHEDULE_STATUS_META,
} from '../../components/recycler/recyclerUtils';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  Skeleton,
  useToast,
} from '../../components/ui';
import { useAuth } from '../../context/useAuth';
import {
  fetchRecyclerProfile,
  fetchRecyclerRequestById,
  fetchRecyclerSchedules,
} from '../../lib/api';
import type { RecyclerDisposalRequest, ScheduleStatus } from '../../types/request';

export function RecyclerSchedulePage() {
  const { accessToken } = useAuth();
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState<ScheduleStatus | ''>('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const [rescheduleTarget, setRescheduleTarget] = useState<RecyclerDisposalRequest | null>(null);
  const [loadingRequestId, setLoadingRequestId] = useState<string | null>(null);

  const profileQuery = useQuery({
    queryKey: ['recycler-profile'],
    queryFn: () => fetchRecyclerProfile(accessToken!),
    enabled: Boolean(accessToken),
  });

  const schedulesQuery = useQuery({
    queryKey: ['recycler-schedules', page, statusFilter, fromDate, toDate],
    queryFn: () =>
      fetchRecyclerSchedules(accessToken!, {
        page,
        limit: 15,
        status: statusFilter || undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
      }),
    enabled: Boolean(accessToken),
  });

  const partner = profileQuery.data?.partner;
  const canProcess = partner
    ? canPartnerProcessRequests(partner.verificationStatus, partner.isActive)
    : false;

  const schedules = schedulesQuery.data?.schedules ?? [];
  const pagination = schedulesQuery.data?.pagination;

  const handleOpenReschedule = async (requestId: string) => {
    if (!accessToken || loadingRequestId) return;
    setLoadingRequestId(requestId);
    try {
      const { request } = await fetchRecyclerRequestById(accessToken, requestId);
      setRescheduleTarget(request);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to load request details for rescheduling.',
        'error',
      );
    } finally {
      setLoadingRequestId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-charcoal-900">Pickup Schedules</h2>
          <p className="mt-1 text-sm text-charcoal-600">
            Track assigned doorstep pickup slots, collector contact info, and reschedule requests when required.
          </p>
        </div>
        <Link to="/recycler/accepted">
          <Button variant="outline" size="sm">
            Schedule From Accepted Queue
          </Button>
        </Link>
      </div>

      <Card className="grid gap-3 sm:grid-cols-4">
        <Select
          label="Schedule Status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as ScheduleStatus | '');
            setPage(1);
          }}
          options={[
            { value: '', label: 'All Statuses' },
            { value: 'SCHEDULED', label: 'Scheduled' },
            { value: 'RESCHEDULED', label: 'Rescheduled' },
            { value: 'COMPLETED', label: 'Completed' },
            { value: 'CANCELLED', label: 'Cancelled' },
          ]}
        />
        <Input
          label="From Date"
          type="date"
          value={fromDate}
          onChange={(e) => {
            setFromDate(e.target.value);
            setPage(1);
          }}
        />
        <Input
          label="To Date"
          type="date"
          value={toDate}
          onChange={(e) => {
            setToDate(e.target.value);
            setPage(1);
          }}
        />
        <div className="flex items-end">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setStatusFilter('');
              setFromDate('');
              setToDate('');
              setPage(1);
            }}
          >
            Reset Filters
          </Button>
        </div>
      </Card>

      {schedulesQuery.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <Card key={idx}>
              <Skeleton className="h-5 w-44" />
              <Skeleton className="mt-2 h-14 w-full" />
            </Card>
          ))}
        </div>
      ) : schedulesQuery.error ? (
        <Card className="border-red-200 bg-red-50">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 text-red-700" />
              <div>
                <h3 className="text-sm font-semibold text-red-900">
                  Unable to load pickup schedules
                </h3>
                <p className="mt-1 text-sm text-red-800">
                  {schedulesQuery.error instanceof Error
                    ? schedulesQuery.error.message
                    : 'Please try again.'}
                </p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => void schedulesQuery.refetch()}>
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </div>
        </Card>
      ) : schedules.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CalendarClock className="h-6 w-6" />}
            title="No pickup schedules found"
            description="Accepted doorstep pickup requests will appear here once a date and collector are assigned."
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {schedules.map((sched) => {
            const schedMeta = SCHEDULE_STATUS_META[sched.status];
            const reqMeta = REQUEST_STATUS_META[sched.request.status];
            const canReschedule =
              canProcess && sched.request.status === 'PICKUP_SCHEDULED';

            return (
              <Card key={sched.id} className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/recycler/requests/${sched.requestId}`}
                        className="font-mono text-sm font-bold text-forest-900 hover:underline"
                      >
                        {sched.request.requestNumber}
                      </Link>
                      <Badge tone={schedMeta.tone}>{schedMeta.label}</Badge>
                      <Badge tone={reqMeta.tone}>Request: {reqMeta.label}</Badge>
                    </div>
                    <p className="text-base font-semibold text-charcoal-900">
                      {formatDisplayDate(sched.scheduledDate)} • {sched.timeSlot}
                    </p>
                    <p className="text-sm text-charcoal-700">
                      {sched.request.item.itemName} (Qty {sched.request.item.quantity}) —{' '}
                      {sched.request.item.category.name}
                    </p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-charcoal-600">
                      <span className="inline-flex items-center gap-1">
                        <Truck className="h-3.5 w-3.5 text-forest-900" />
                        Collector: {sched.collectorName} ({sched.collectorPhone})
                      </span>
                      {sched.vehicleInfo && <span>Vehicle: {sched.vehicleInfo}</span>}
                      {sched.request.citizen.phone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5 text-forest-900" />
                          Citizen: {sched.request.citizen.fullName} ({sched.request.citizen.phone})
                        </span>
                      )}
                    </div>
                    {sched.request.pickupAddress && (
                      <p className="text-xs text-charcoal-500">
                        Address: {sched.request.pickupAddress}
                      </p>
                    )}
                    {sched.notes && (
                      <p className="text-xs text-charcoal-500">Schedule notes: {sched.notes}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {canReschedule && (
                      <Button
                        size="sm"
                        variant="outline"
                        isLoading={loadingRequestId === sched.requestId}
                        onClick={() => void handleOpenReschedule(sched.requestId)}
                      >
                        Reschedule
                      </Button>
                    )}
                    <Link to={`/recycler/requests/${sched.requestId}`}>
                      <Button size="sm" variant="ghost">
                        Open Request <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}

          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-sm text-charcoal-600">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} schedules)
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

      <SchedulePickupModal
        request={rescheduleTarget}
        isOpen={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
      />
    </div>
  );
}
