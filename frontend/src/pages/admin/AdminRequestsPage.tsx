import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  BatteryCharging,
  ClipboardList,
  RefreshCw,
  Search,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  ALL_REQUEST_STATUSES,
  formatDisplayDate,
  REQUEST_STATUS_META,
} from '../../components/citizen/requestUtils';
import { DISPOSAL_OUTCOME_META } from '../../components/recycler/recyclerUtils';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  Skeleton,
} from '../../components/ui';
import { useAuth } from '../../context/useAuth';
import {
  fetchAdminCategories,
  fetchAdminPartners,
  fetchAdminRequests,
} from '../../lib/api';
import type { CollectionMode, RequestStatus } from '../../types/request';

export function AdminRequestsPage() {
  const { accessToken } = useAuth();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<RequestStatus | ''>('');
  const [partnerIdFilter, setPartnerIdFilter] = useState('');
  const [categoryIdFilter, setCategoryIdFilter] = useState('');
  const [collectionModeFilter, setCollectionModeFilter] = useState<CollectionMode | ''>('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const partnersQuery = useQuery({
    queryKey: ['admin-partners', 'filter-dropdown'],
    queryFn: () => fetchAdminPartners(accessToken!, { page: 1, limit: 100 }),
    enabled: Boolean(accessToken),
  });

  const categoriesQuery = useQuery({
    queryKey: ['admin-categories', 'filter-dropdown'],
    queryFn: () => fetchAdminCategories(accessToken!),
    enabled: Boolean(accessToken),
  });

  const requestsQuery = useQuery({
    queryKey: [
      'admin-requests',
      page,
      statusFilter,
      partnerIdFilter,
      categoryIdFilter,
      collectionModeFilter,
      fromDate,
      toDate,
      search.trim(),
    ],
    queryFn: () =>
      fetchAdminRequests(accessToken!, {
        page,
        limit: 20,
        status: statusFilter || undefined,
        partnerId: partnerIdFilter || undefined,
        categoryId: categoryIdFilter || undefined,
        collectionMode: collectionModeFilter || undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
        search: search.trim() || undefined,
      }),
    enabled: Boolean(accessToken),
  });

  const requests = requestsQuery.data?.requests ?? [];
  const pagination = requestsQuery.data?.pagination;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-charcoal-900">Request Management</h2>
        <p className="mt-1 text-sm text-charcoal-600">
          Monitor every disposal request across citizens and recyclers, including complete status timelines and handover records.
        </p>
      </div>

      <Card className="space-y-3">
        <div className="grid gap-3 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-charcoal-400" />
              <Input
                aria-label="Search platform requests"
                placeholder="Search request number, item, citizen, or partner..."
                className="pl-9"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>
          <Select
            aria-label="Filter by request status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as RequestStatus | '');
              setPage(1);
            }}
            options={[
              { value: '', label: 'All Statuses' },
              ...ALL_REQUEST_STATUSES.map((s) => ({
                value: s,
                label: REQUEST_STATUS_META[s].label,
              })),
            ]}
          />
          <Select
            aria-label="Filter by collection mode"
            value={collectionModeFilter}
            onChange={(e) => {
              setCollectionModeFilter(e.target.value as CollectionMode | '');
              setPage(1);
            }}
            options={[
              { value: '', label: 'All Collection Modes' },
              { value: 'PICKUP', label: 'Pickup' },
              { value: 'DROPOFF', label: 'Drop-off' },
            ]}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <Select
            label="Partner"
            value={partnerIdFilter}
            onChange={(e) => {
              setPartnerIdFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: '', label: 'All Partners' },
              ...(partnersQuery.data?.partners ?? []).map((p) => ({
                value: p.id,
                label: p.organizationName,
              })),
            ]}
          />
          <Select
            label="Category"
            value={categoryIdFilter}
            onChange={(e) => {
              setCategoryIdFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: '', label: 'All Categories' },
              ...(categoriesQuery.data?.categories ?? []).map((c) => ({
                value: c.id,
                label: c.name,
              })),
            ]}
          />
          <Input
            label="Created From"
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
          />
          <Input
            label="Created To"
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </Card>

      {requestsQuery.isLoading ? (
        <Card className="space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-14 w-full" />
          ))}
        </Card>
      ) : requestsQuery.error ? (
        <Card className="border-red-200 bg-red-50">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 text-red-700" />
              <div>
                <h3 className="text-sm font-semibold text-red-900">Unable to load requests</h3>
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
            title="No matching disposal requests"
            description="Adjust filters above or wait for new citizen submissions."
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {requests.map((req) => {
            const meta = REQUEST_STATUS_META[req.status];
            return (
              <Card key={req.id} className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/admin/requests/${req.id}`}
                      className="font-mono text-sm font-bold text-forest-900 hover:underline"
                    >
                      {req.requestNumber}
                    </Link>
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                    <Badge tone="neutral">{req.collectionMode}</Badge>
                    {req.item.category.isBatteryCategory && (
                      <Badge tone="warning">
                        <BatteryCharging className="mr-1 inline h-3 w-3" />
                        Battery
                      </Badge>
                    )}
                    {req.partner.isDemo && <Badge tone="info">Demo Partner</Badge>}
                  </div>
                  <p className="text-sm font-semibold text-charcoal-900">
                    {req.item.itemName} (Qty {req.item.quantity}) — {req.item.category.name}
                  </p>
                  <p className="text-xs text-charcoal-600">
                    Citizen: <strong>{req.user.profile?.fullName ?? req.user.email}</strong> → Partner:{' '}
                    <strong>{req.partner.organizationName}</strong> • Preferred{' '}
                    {formatDisplayDate(req.preferredDate)}
                  </p>
                  {req.disposalRecord && (
                    <p className="text-xs text-forest-900">
                      Disposal Record:{' '}
                      {DISPOSAL_OUTCOME_META[req.disposalRecord.outcomeStatus].label} (Qty{' '}
                      {req.disposalRecord.actualQuantity}
                      {req.disposalRecord.weightKg != null
                        ? `, ${req.disposalRecord.weightKg} kg`
                        : ''}
                      )
                    </p>
                  )}
                </div>

                <Link to={`/admin/requests/${req.id}`}>
                  <Button variant="outline" size="sm">
                    Inspect Timeline <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </Card>
            );
          })}

          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-sm text-charcoal-600">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} requests)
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
    </div>
  );
}
