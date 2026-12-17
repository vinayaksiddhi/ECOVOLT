import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Clock,
  Inbox,
  MapPin,
  PlusCircle,
  RefreshCw,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  computeCitizenDashboardStats,
  formatDisplayDate,
  REQUEST_STATUS_META,
} from '../../components/citizen/requestUtils';
import { Badge, Button, Card, CardHeader, EmptyState, Skeleton } from '../../components/ui';
import { useAuth } from '../../context/useAuth';
import { fetchMyRequests } from '../../lib/api';

export function CitizenDashboardPage() {
  const { accessToken, user } = useAuth();

  const requestsQuery = useQuery({
    queryKey: ['citizen-dashboard-requests'],
    queryFn: () => fetchMyRequests(accessToken!, { limit: 50 }),
    enabled: Boolean(accessToken),
  });

  const requests = requestsQuery.data?.requests ?? [];
  const totalCount = requestsQuery.data?.pagination.total;
  const stats = computeCitizenDashboardStats(requests, totalCount);
  const recentRequests = requests.slice(0, 5);

  const displayName = user?.profile?.fullName ?? user?.email ?? 'Citizen';

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <Card tone="dark" className="relative overflow-hidden">
        <div className="bg-topo-grid-dark pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <Badge tone="volt">Citizen Workspace</Badge>
            <h1 className="mt-2.5 break-words font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Welcome, {displayName}
            </h1>
            <p className="mt-1 text-sm text-forest-200/85">
              {user?.profile?.city
                ? `Coordinating verified e-waste recovery in ${user.profile.city}.`
                : 'Register electronic items, choose verified recyclers, and track disposal handovers.'}
            </p>
          </div>
          <Link to="/dashboard/raise-request" className="shrink-0">
            <Button variant="volt" size="lg">
              <PlusCircle className="h-4 w-4" />
              Raise Disposal Request
            </Button>
          </Link>
        </div>
      </Card>

      {/* Real Database Statistics */}
      {requestsQuery.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-8 w-16" />
            </Card>
          ))}
        </div>
      ) : requestsQuery.isError ? (
        <Card className="border-red-200 bg-red-50">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
              <div>
                <h2 className="text-sm font-semibold text-red-950">
                  Unable to load your dashboard metrics
                </h2>
                <p className="mt-1 text-xs text-red-800">
                  {requestsQuery.error instanceof Error
                    ? requestsQuery.error.message
                    : 'Could not reach the backend API.'}
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void requestsQuery.refetch()}
              isLoading={requestsQuery.isRefetching}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">
                Total Requests
              </span>
              <ClipboardList className="h-4 w-4 text-forest-900" />
            </div>
            <p className="mt-2 text-3xl font-bold text-charcoal-900">{stats.total}</p>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">
                Submitted
              </span>
              <Inbox className="h-4 w-4 text-sky-700" />
            </div>
            <p className="mt-2 text-3xl font-bold text-charcoal-900">{stats.submitted}</p>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">
                In Progress
              </span>
              <Clock className="h-4 w-4 text-amber-700" />
            </div>
            <p className="mt-2 text-3xl font-bold text-charcoal-900">{stats.inProgress}</p>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">
                Completed
              </span>
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            </div>
            <p className="mt-2 text-3xl font-bold text-charcoal-900">{stats.completed}</p>
          </Card>
        </div>
      )}

      {/* Quick Actions */}
      <div className="grid gap-4 md:grid-cols-3">
        <Link to="/dashboard/raise-request" className="group block">
          <Card className="h-full transition-colors group-hover:border-forest-700">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-forest-50 text-forest-900">
              <PlusCircle className="h-5 w-5" />
            </div>
            <h2 className="mt-3 text-base font-semibold text-charcoal-900">
              Raise Disposal Request
            </h2>
            <p className="mt-1 text-xs text-charcoal-600">
              Register an item, attach an optional photo, and schedule pickup or drop-off.
            </p>
          </Card>
        </Link>

        <Link to="/dashboard/recyclers" className="group block">
          <Card className="h-full transition-colors group-hover:border-forest-700">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-forest-50 text-forest-900">
              <MapPin className="h-5 w-5" />
            </div>
            <h2 className="mt-3 text-base font-semibold text-charcoal-900">Find Recyclers</h2>
            <p className="mt-1 text-xs text-charcoal-600">
              Explore verified collection partners on OpenStreetMap by accepted category.
            </p>
          </Card>
        </Link>

        <Link to="/dashboard/disposal-guide" className="group block">
          <Card className="h-full transition-colors group-hover:border-forest-700">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-forest-50 text-forest-900">
              <BookOpen className="h-5 w-5" />
            </div>
            <h2 className="mt-3 text-base font-semibold text-charcoal-900">Disposal Guide</h2>
            <p className="mt-1 text-xs text-charcoal-600">
              Review safe handling instructions and the separate battery disposal pathway.
            </p>
          </Card>
        </Link>
      </div>

      {/* Recent Disposal Requests */}
      <Card>
        <CardHeader
          title="Recent Disposal Requests"
          description="Your latest requests tracked directly from PostgreSQL."
          action={
            requests.length > 0 ? (
              <Link to="/dashboard/requests">
                <Button variant="outline" size="sm">
                  View All
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            ) : undefined
          }
        />

        {requestsQuery.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : requestsQuery.isError ? null : recentRequests.length === 0 ? (
          <EmptyState
            icon={<ClipboardList className="h-6 w-6" />}
            title="No disposal requests yet"
            description="When you register an electronic item and submit a request to a verified recycler, it will appear here."
            action={
              <Link to="/dashboard/raise-request">
                <Button>Raise Your First Request</Button>
              </Link>
            }
          />
        ) : (
          <div className="divide-y divide-surface-border">
            {recentRequests.map((req) => {
              const statusMeta = REQUEST_STATUS_META[req.status];
              return (
                <Link
                  key={req.id}
                  to={`/dashboard/requests/${encodeURIComponent(req.id)}`}
                  className="flex flex-col justify-between gap-3 py-3.5 transition-colors hover:bg-surface-canvas sm:flex-row sm:items-center sm:px-2"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-charcoal-900">
                        {req.item.itemName}
                      </span>
                      <span className="text-xs font-medium text-charcoal-500">
                        ({req.requestNumber})
                      </span>
                    </div>
                    <p className="text-xs text-charcoal-600">
                      {req.item.category.name} • {req.partner.organizationName} • Requested{' '}
                      {formatDisplayDate(req.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                    <ArrowRight className="h-4 w-4 text-charcoal-500" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
