import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Inbox,
  PackageCheck,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDisplayDate, REQUEST_STATUS_META } from '../../components/citizen/requestUtils';
import {
  formatVerificationNotice,
  SCHEDULE_STATUS_META,
  VERIFICATION_STATUS_META,
} from '../../components/recycler/recyclerUtils';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Skeleton,
} from '../../components/ui';
import { useAuth } from '../../context/useAuth';
import {
  fetchRecyclerProfile,
  fetchRecyclerRequests,
  fetchRecyclerSchedules,
} from '../../lib/api';

export function RecyclerDashboardPage() {
  const { accessToken } = useAuth();

  const profileQuery = useQuery({
    queryKey: ['recycler-profile'],
    queryFn: () => fetchRecyclerProfile(accessToken!),
    enabled: Boolean(accessToken),
  });

  const requestsQuery = useQuery({
    queryKey: ['recycler-dashboard-requests'],
    queryFn: () => fetchRecyclerRequests(accessToken!, { page: 1, limit: 5 }),
    enabled: Boolean(accessToken),
  });

  const schedulesQuery = useQuery({
    queryKey: ['recycler-dashboard-schedules'],
    queryFn: () => fetchRecyclerSchedules(accessToken!, { page: 1, limit: 5 }),
    enabled: Boolean(accessToken),
  });

  const partner = profileQuery.data?.partner;
  const summary = requestsQuery.data?.summary;
  const recentRequests = requestsQuery.data?.requests ?? [];
  const upcomingSchedules = (schedulesQuery.data?.schedules ?? []).filter(
    (s) => s.status === 'SCHEDULED' || s.status === 'RESCHEDULED',
  );

  const isLoading =
    profileQuery.isLoading || requestsQuery.isLoading || schedulesQuery.isLoading;
  const errorObj = profileQuery.error ?? requestsQuery.error ?? schedulesQuery.error;

  const verificationMeta = partner
    ? VERIFICATION_STATUS_META[partner.verificationStatus]
    : null;
  const verificationNotice = partner
    ? formatVerificationNotice(
        partner.verificationStatus,
        partner.isActive,
        partner.verificationRemarks,
      )
    : null;

  return (
    <div className="space-y-6">
      <Card tone="dark" className="relative overflow-hidden">
        <div className="bg-topo-grid-dark pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-2xl font-bold text-white">
                {partner ? partner.organizationName : 'Recycler Partner Overview'}
              </h2>
              {verificationMeta && (
                <Badge tone={verificationMeta.tone}>{verificationMeta.label}</Badge>
              )}
              {partner?.isDemo && <Badge tone="volt">Demo Partner</Badge>}
            </div>
            <p className="mt-1.5 text-sm text-forest-200/85">
              {partner
                ? `${partner.city}, ${partner.state} • ${partner.supportsPickup ? 'Pickup Enabled' : 'Drop-off Only'}${partner.supportsPickup && partner.supportsDropoff ? ' + Drop-off' : ''}`
                : 'Monitor incoming citizen disposal requests, pickup schedules, and verified handover logs.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link to="/recycler/incoming">
              <Button variant="volt" size="sm">
                <Inbox className="h-4 w-4" />
                Review Incoming
              </Button>
            </Link>
            <Link to="/recycler/profile">
              <Button variant="outline-dark" size="sm">
                <Building2 className="h-4 w-4" />
                Partner Profile
              </Button>
            </Link>
          </div>
        </div>
      </Card>

      {verificationNotice && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div className="space-y-1">
            <p className="font-semibold">Partner Processing Restricted</p>
            <p>{verificationNotice}</p>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <Card key={idx}>
                <Skeleton className="h-4 w-28" />
                <Skeleton className="mt-3 h-8 w-16" />
              </Card>
            ))}
          </div>
          <Card className="space-y-3">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-24 w-full" />
          </Card>
        </div>
      ) : errorObj ? (
        <Card className="border-red-200 bg-red-50">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 text-red-700" />
              <div>
                <h3 className="text-sm font-semibold text-red-900">
                  Unable to load recycler overview
                </h3>
                <p className="mt-1 text-sm text-red-800">
                  {errorObj instanceof Error ? errorObj.message : 'Please try again.'}
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void profileQuery.refetch();
                void requestsQuery.refetch();
                void schedulesQuery.refetch();
              }}
            >
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </div>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">
                  Incoming Queue
                </p>
                <Inbox className="h-4 w-4 text-sky-700" />
              </div>
              <p className="mt-2 text-3xl font-bold text-charcoal-900">
                {summary?.incoming ?? 0}
              </p>
              <p className="mt-1 text-xs text-charcoal-500">Submitted or under review</p>
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">
                  Accepted & Scheduled
                </p>
                <CalendarClock className="h-4 w-4 text-forest-900" />
              </div>
              <p className="mt-2 text-3xl font-bold text-charcoal-900">
                {(summary?.accepted ?? 0) + (summary?.pickupScheduled ?? 0)}
              </p>
              <p className="mt-1 text-xs text-charcoal-500">Awaiting pickup or drop-off</p>
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">
                  Collection & Processing
                </p>
                <PackageCheck className="h-4 w-4 text-amber-700" />
              </div>
              <p className="mt-2 text-3xl font-bold text-charcoal-900">
                {summary?.inCollectionOrFacility ?? 0}
              </p>
              <p className="mt-1 text-xs text-charcoal-500">Collected, received, or in processing</p>
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">
                  Completed Handovers
                </p>
                <CheckCircle2 className="h-4 w-4 text-emeraldBrand-600" />
              </div>
              <p className="mt-2 text-3xl font-bold text-charcoal-900">
                {summary?.completed ?? 0}
              </p>
              <p className="mt-1 text-xs text-charcoal-500">
                Total assigned requests: {summary?.total ?? 0}
              </p>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader
                title="Recent Disposal Requests"
                description="Latest requests routed to your verified organisation."
                action={
                  <Link
                    to="/recycler/incoming"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-forest-900 hover:underline"
                  >
                    View all <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                }
              />

              {recentRequests.length === 0 ? (
                <EmptyState
                  icon={<ClipboardList className="h-6 w-6" />}
                  title="No requests assigned yet"
                  description="When citizens select your partner organisation for e-waste pickup or drop-off, requests will appear here."
                />
              ) : (
                <div className="divide-y divide-surface-border">
                  {recentRequests.map((req) => {
                    const statusMeta = REQUEST_STATUS_META[req.status];
                    return (
                      <Link
                        key={req.id}
                        to={`/recycler/requests/${req.id}`}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 transition-colors hover:bg-surface-canvas"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-forest-900">
                              {req.requestNumber}
                            </span>
                            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                            {req.item.category.isBatteryCategory && (
                              <Badge tone="warning">Battery Pathway</Badge>
                            )}
                          </div>
                          <p className="mt-1 truncate text-sm font-medium text-charcoal-900">
                            {req.item.itemName} (Qty {req.item.quantity})
                          </p>
                          <p className="text-xs text-charcoal-500">
                            {req.citizen.fullName} • {req.collectionMode} • Preferred{' '}
                            {formatDisplayDate(req.preferredDate)}
                          </p>
                        </div>
                        <ArrowRight className="h-4 w-4 shrink-0 text-charcoal-400" />
                      </Link>
                    );
                  })}
                </div>
              )}
            </Card>

            <Card>
              <CardHeader
                title="Upcoming Pickup Schedules"
                description="Assigned doorstep pickups awaiting collection."
                action={
                  <Link
                    to="/recycler/schedule"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-forest-900 hover:underline"
                  >
                    Open schedule <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                }
              />

              {upcomingSchedules.length === 0 ? (
                <EmptyState
                  icon={<CalendarClock className="h-6 w-6" />}
                  title="No pending pickup slots"
                  description="Accepted doorstep pickup requests can be assigned a collector and time slot from the schedule queue."
                />
              ) : (
                <div className="divide-y divide-surface-border">
                  {upcomingSchedules.map((sched) => {
                    const meta = SCHEDULE_STATUS_META[sched.status];
                    return (
                      <Link
                        key={sched.id}
                        to={`/recycler/requests/${sched.requestId}`}
                        className="block py-3 transition-colors hover:bg-surface-canvas"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-forest-900">
                            {sched.request.requestNumber}
                          </span>
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                        </div>
                        <p className="mt-1 text-sm font-medium text-charcoal-900">
                          {sched.request.item.itemName} — {formatDisplayDate(sched.scheduledDate)} (
                          {sched.timeSlot})
                        </p>
                        <p className="text-xs text-charcoal-500">
                          Collector: {sched.collectorName} ({sched.collectorPhone})
                          {sched.request.pickupAddress ? ` • ${sched.request.pickupAddress}` : ''}
                        </p>
                      </Link>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>

          {partner && (
            <Card>
              <CardHeader
                title="Partner Authorisation & Capabilities"
                description="Accepted categories and collection modes visible to citizens."
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2 text-sm text-charcoal-700">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-forest-900" />
                    <span>
                      Registration Ref:{' '}
                      <strong className="text-charcoal-900">
                        {partner.registrationNumber ?? 'Not recorded'}
                      </strong>
                    </span>
                  </div>
                  <p>
                    Service Areas:{' '}
                    <span className="text-charcoal-900">
                      {partner.serviceAreas.length > 0
                        ? partner.serviceAreas.join(', ')
                        : 'Not specified'}
                    </span>
                  </p>
                  <p>
                    Operating Hours:{' '}
                    <span className="text-charcoal-900">
                      {partner.operatingHours ?? 'Not specified'}
                    </span>
                  </p>
                </div>
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-charcoal-500">
                    Accepted E-Waste Categories ({partner.categories.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {partner.categories.map((cat) => (
                      <Badge
                        key={cat.id}
                        tone={cat.isBatteryCategory ? 'warning' : 'neutral'}
                      >
                        {cat.name}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
