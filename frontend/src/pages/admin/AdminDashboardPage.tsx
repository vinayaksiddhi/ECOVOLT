import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  Info,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDisplayDate, REQUEST_STATUS_META } from '../../components/citizen/requestUtils';
import { VERIFICATION_STATUS_META } from '../../components/recycler/recyclerUtils';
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
  fetchAdminAnalytics,
  fetchAdminPartners,
  fetchAdminRequests,
} from '../../lib/api';

export function AdminDashboardPage() {
  const { accessToken } = useAuth();

  const analyticsQuery = useQuery({
    queryKey: ['admin-analytics'],
    queryFn: () => fetchAdminAnalytics(accessToken!),
    enabled: Boolean(accessToken),
  });

  const pendingPartnersQuery = useQuery({
    queryKey: ['admin-partners', 'PENDING-preview'],
    queryFn: () =>
      fetchAdminPartners(accessToken!, {
        verificationStatus: 'PENDING',
        page: 1,
        limit: 5,
      }),
    enabled: Boolean(accessToken),
  });

  const recentRequestsQuery = useQuery({
    queryKey: ['admin-requests', 'overview-recent'],
    queryFn: () => fetchAdminRequests(accessToken!, { page: 1, limit: 5 }),
    enabled: Boolean(accessToken),
  });

  const analytics = analyticsQuery.data;
  const summary = analytics?.summary;
  const pendingPartners = pendingPartnersQuery.data?.partners ?? [];
  const recentRequests = recentRequestsQuery.data?.requests ?? [];

  const isLoading =
    analyticsQuery.isLoading ||
    pendingPartnersQuery.isLoading ||
    recentRequestsQuery.isLoading;
  const errorObj =
    analyticsQuery.error ?? pendingPartnersQuery.error ?? recentRequestsQuery.error;

  return (
    <div className="space-y-6">
      <Card tone="dark" className="relative overflow-hidden">
        <div className="bg-topo-grid-dark pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <Badge tone="volt">Platform Operations</Badge>
            <h2 className="mt-2 font-display text-2xl font-bold text-white">
              Administrator Overview
            </h2>
            <p className="mt-1 text-sm text-forest-200/85">
              Monitor platform accounts, verify e-waste partners, audit disposal records, and inspect real PostgreSQL metrics.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link to="/admin/recyclers">
              <Button variant="volt" size="sm">
                <Building2 className="h-4 w-4" />
                Provision Recycler
              </Button>
            </Link>
            <Link to="/admin/analytics">
              <Button variant="outline-dark" size="sm">
                <BarChart3 className="h-4 w-4" />
                View Analytics
              </Button>
            </Link>
          </div>
        </div>
      </Card>

      {isLoading ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Card key={i}>
                <Skeleton className="h-4 w-28" />
                <Skeleton className="mt-3 h-8 w-16" />
              </Card>
            ))}
          </div>
          <Card>
            <Skeleton className="h-32 w-full" />
          </Card>
        </div>
      ) : errorObj ? (
        <Card className="border-red-200 bg-red-50">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 text-red-700" />
              <div>
                <h3 className="text-sm font-semibold text-red-900">
                  Unable to load administrator overview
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
                void analyticsQuery.refetch();
                void pendingPartnersQuery.refetch();
                void recentRequestsQuery.refetch();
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
                  Registered Users
                </p>
                <Users className="h-4 w-4 text-forest-900" />
              </div>
              <p className="mt-2 text-3xl font-bold text-charcoal-900">
                {summary?.totalUsers ?? 0}
              </p>
              <p className="mt-1 text-xs text-charcoal-500">
                {summary?.citizenCount ?? 0} citizens • {summary?.recyclerCount ?? 0} recyclers •{' '}
                {summary?.adminCount ?? 0} admins
              </p>
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">
                  Verified Partners
                </p>
                <ShieldCheck className="h-4 w-4 text-emeraldBrand-600" />
              </div>
              <p className="mt-2 text-3xl font-bold text-charcoal-900">
                {summary?.verifiedPartners ?? 0}
              </p>
              <p className="mt-1 text-xs text-charcoal-500">
                {summary?.pendingPartners ?? 0} pending verification • {summary?.demoPartners ?? 0}{' '}
                demo records
              </p>
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">
                  Pending / Active Requests
                </p>
                <Clock className="h-4 w-4 text-amber-700" />
              </div>
              <p className="mt-2 text-3xl font-bold text-charcoal-900">
                {(summary?.pendingRequests ?? 0) + (summary?.activeRequests ?? 0)}
              </p>
              <p className="mt-1 text-xs text-charcoal-500">
                {summary?.pendingRequests ?? 0} awaiting review • Total: {summary?.totalRequests ?? 0}
              </p>
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">
                  Completed Handovers
                </p>
                <CheckCircle2 className="h-4 w-4 text-forest-900" />
              </div>
              <p className="mt-2 text-3xl font-bold text-charcoal-900">
                {summary?.completedHandovers ?? 0}
              </p>
              <p className="mt-1 text-xs text-charcoal-500">
                Verified disposal logs: {summary?.verifiedDisposalRecords ?? 0}
              </p>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader
                title="Partner Verification Queue"
                description="Partners awaiting approval before appearing eligible for citizen requests."
                action={
                  <Link
                    to="/admin/verification"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-forest-900 hover:underline"
                  >
                    Open Verification <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                }
              />

              {pendingPartners.length === 0 ? (
                <EmptyState
                  icon={<ShieldCheck className="h-6 w-6" />}
                  title="No partners pending verification"
                  description="All partner organisations have been reviewed."
                />
              ) : (
                <div className="divide-y divide-surface-border">
                  {pendingPartners.map((partner) => {
                    const meta = VERIFICATION_STATUS_META[partner.verificationStatus];
                    return (
                      <div
                        key={partner.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-sm font-semibold text-charcoal-900">
                              {partner.organizationName}
                            </p>
                            <Badge tone={meta.tone}>{meta.label}</Badge>
                            {partner.isDemo && <Badge tone="info">Demo</Badge>}
                          </div>
                          <p className="text-xs text-charcoal-500">
                            {partner.city}, {partner.state} •{' '}
                            {partner.registrationNumber ?? 'No reg ref'}
                          </p>
                        </div>
                        <Link to="/admin/verification">
                          <Button variant="outline" size="sm">
                            Review
                          </Button>
                        </Link>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            <Card>
              <CardHeader
                title="Recent Platform Requests"
                description="Cross-platform visibility into citizen disposal requests."
                action={
                  <Link
                    to="/admin/requests"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-forest-900 hover:underline"
                  >
                    View all requests <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                }
              />

              {recentRequests.length === 0 ? (
                <EmptyState
                  icon={<ClipboardList className="h-6 w-6" />}
                  title="No disposal requests yet"
                  description="Submitted citizen e-waste disposal requests will appear here."
                />
              ) : (
                <div className="divide-y divide-surface-border">
                  {recentRequests.map((req) => {
                    const meta = REQUEST_STATUS_META[req.status];
                    return (
                      <Link
                        key={req.id}
                        to={`/admin/requests/${req.id}`}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 transition-colors hover:bg-surface-canvas"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-forest-900">
                              {req.requestNumber}
                            </span>
                            <Badge tone={meta.tone}>{meta.label}</Badge>
                            {req.partner.isDemo && <Badge tone="info">Demo Partner</Badge>}
                          </div>
                          <p className="mt-1 truncate text-sm font-medium text-charcoal-900">
                            {req.item.itemName} → {req.partner.organizationName}
                          </p>
                          <p className="text-xs text-charcoal-500">
                            {req.user.profile?.fullName ?? req.user.email} • Preferred{' '}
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
          </div>

          {analytics?.methodologyNote && (
            <div className="flex items-start gap-3 rounded-xl border border-surface-border bg-white p-4 text-xs text-charcoal-600">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-forest-900" />
              <p>
                <strong className="text-charcoal-900">Data Integrity Policy: </strong>
                {analytics.methodologyNote}
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
