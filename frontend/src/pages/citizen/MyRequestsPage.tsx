import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  BatteryCharging,
  ClipboardList,
  PlusCircle,
  RefreshCw,
  Search,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ALL_REQUEST_STATUSES,
  filterRequestsBySearch,
  formatDisplayDate,
  REQUEST_STATUS_META,
} from '../../components/citizen/requestUtils';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  Skeleton,
  Table,
  type TableColumn,
} from '../../components/ui';
import { useAuth } from '../../context/useAuth';
import { fetchMyRequests } from '../../lib/api';
import type { DisposalRequest, RequestStatus } from '../../types/request';

export function MyRequestsPage() {
  const { accessToken } = useAuth();
  const navigate = useNavigate();

  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [search, setSearch] = useState('');

  const requestsQuery = useQuery({
    queryKey: ['my-requests', page, statusFilter],
    queryFn: () =>
      fetchMyRequests(accessToken!, {
        page,
        limit: 10,
        status: (statusFilter || undefined) as RequestStatus | undefined,
      }),
    enabled: Boolean(accessToken),
  });

  const rawRequests = useMemo(
    () => requestsQuery.data?.requests ?? [],
    [requestsQuery.data?.requests],
  );
  const pagination = requestsQuery.data?.pagination;

  const filteredRequests = useMemo(
    () => filterRequestsBySearch(rawRequests, search),
    [rawRequests, search],
  );

  const columns: TableColumn<DisposalRequest>[] = [
    {
      key: 'requestNumber',
      header: 'Request #',
      render: (row) => (
        <Link
          to={`/dashboard/requests/${encodeURIComponent(row.id)}`}
          className="font-semibold text-forest-900 hover:underline"
        >
          {row.requestNumber}
        </Link>
      ),
    },
    {
      key: 'item',
      header: 'Item',
      render: (row) => (
        <div>
          <p className="font-medium text-charcoal-900">{row.item.itemName}</p>
          <p className="text-xs text-charcoal-500">Qty {row.item.quantity}</p>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={row.item.category.isBatteryCategory ? 'danger' : 'neutral'}>
            {row.item.category.isBatteryCategory && <BatteryCharging className="mr-1 h-3 w-3" />}
            {row.item.category.name}
          </Badge>
        </div>
      ),
    },
    {
      key: 'partner',
      header: 'Recycler',
      render: (row) => (
        <div>
          <p className="text-sm text-charcoal-900">{row.partner.organizationName}</p>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-charcoal-500">
            <span>{row.collectionMode === 'PICKUP' ? 'Pickup' : 'Drop-off'}</span>
            {row.partner.isDemo && <Badge tone="info">Demo</Badge>}
          </div>
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Submitted',
      render: (row) => (
        <div>
          <p className="text-sm text-charcoal-800">{formatDisplayDate(row.createdAt)}</p>
          <p className="text-xs text-charcoal-500">
            Pref: {formatDisplayDate(row.preferredDate)}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => {
        const meta = REQUEST_STATUS_META[row.status];
        return <Badge tone={meta.tone}>{meta.label}</Badge>;
      },
    },
    {
      key: 'action',
      header: '',
      className: 'text-right',
      render: (row) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate(`/dashboard/requests/${encodeURIComponent(row.id)}`)}
        >
          Details
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      ),
    },
  ];

  const hasFilters = Boolean(statusFilter || search.trim());

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Badge tone="forest">Citizen Requests</Badge>
          <h1 className="mt-2 text-2xl font-bold text-charcoal-900">My Disposal Requests</h1>
          <p className="mt-1 text-sm text-charcoal-600">
            Track submitted requests, review scheduled pickups, and inspect full handover timelines.
          </p>
        </div>
        <Link to="/dashboard/raise-request" className="shrink-0">
          <Button>
            <PlusCircle className="h-4 w-4" />
            Raise Request
          </Button>
        </Link>
      </div>

      <Card padding="sm">
        <div className="grid gap-3 md:grid-cols-3">
          <div className="relative md:col-span-2">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-500"
              aria-hidden="true"
            />
            <Input
              aria-label="Filter current page by request number or item name"
              placeholder="Search on current page by request #, item name, or recycler..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select
            aria-label="Filter by request status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            placeholder="All Statuses"
            options={ALL_REQUEST_STATUSES.map((status) => ({
              value: status,
              label: REQUEST_STATUS_META[status].label,
            }))}
          />
        </div>
      </Card>

      {requestsQuery.isLoading && (
        <Card className="space-y-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </Card>
      )}

      {requestsQuery.isError && (
        <Card className="border-red-200 bg-red-50">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
              <div>
                <h2 className="text-sm font-semibold text-red-950">
                  Unable to load your disposal requests
                </h2>
                <p className="mt-1 text-xs text-red-800">
                  {requestsQuery.error instanceof Error
                    ? requestsQuery.error.message
                    : 'Request failed.'}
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
      )}

      {!requestsQuery.isLoading && !requestsQuery.isError && filteredRequests.length === 0 && (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" />}
          title={hasFilters ? 'No matching requests found' : 'No disposal requests yet'}
          description={
            hasFilters
              ? 'No requests matched your status filter or search term.'
              : 'You have not submitted any e-waste disposal requests yet.'
          }
          action={
            hasFilters ? (
              <Button
                variant="outline"
                onClick={() => {
                  setStatusFilter('');
                  setSearch('');
                  setPage(1);
                }}
              >
                Clear Filters
              </Button>
            ) : (
              <Link to="/dashboard/raise-request">
                <Button>Raise Disposal Request</Button>
              </Link>
            )
          }
        />
      )}

      {!requestsQuery.isLoading && !requestsQuery.isError && filteredRequests.length > 0 && (
        <>
          <div className="hidden md:block">
            <Table
              columns={columns}
              data={filteredRequests}
              keyExtractor={(row) => row.id}
            />
          </div>

          <div className="space-y-3 md:hidden">
            {filteredRequests.map((row) => {
              const meta = REQUEST_STATUS_META[row.status];
              return (
                <Link
                  key={row.id}
                  to={`/dashboard/requests/${encodeURIComponent(row.id)}`}
                  className="block"
                >
                  <Card className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-forest-900">{row.requestNumber}</span>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-charcoal-900">{row.item.itemName}</p>
                      <p className="text-xs text-charcoal-600">
                        {row.item.category.name} • {row.partner.organizationName}
                      </p>
                    </div>
                    <div className="flex items-center justify-between border-t border-surface-border pt-2 text-xs text-charcoal-500">
                      <span>Submitted {formatDisplayDate(row.createdAt)}</span>
                      <span className="font-medium text-forest-900">View Details →</span>
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>

          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-surface-border pt-4 text-sm">
              <span className="text-charcoal-500">
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
