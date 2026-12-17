import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Download,
  FileCheck2,
  RefreshCw,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { buildCsvDocument } from '../../components/admin/adminUtils';
import { formatDisplayDateTime } from '../../components/citizen/requestUtils';
import {
  ALL_DISPOSAL_OUTCOMES,
  DISPOSAL_OUTCOME_META,
} from '../../components/recycler/recyclerUtils';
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
import { fetchAdminDisposalRecords, fetchAdminPartners } from '../../lib/api';
import type { DisposalOutcome } from '../../types/request';

export function AdminDisposalRecordsPage() {
  const { accessToken } = useAuth();

  const [outcomeFilter, setOutcomeFilter] = useState<DisposalOutcome | ''>('');
  const [partnerIdFilter, setPartnerIdFilter] = useState('');
  const [verifiedDataFilter, setVerifiedDataFilter] = useState<'all' | 'true' | 'false'>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const partnersQuery = useQuery({
    queryKey: ['admin-partners', 'filter-dropdown'],
    queryFn: () => fetchAdminPartners(accessToken!, { page: 1, limit: 100 }),
    enabled: Boolean(accessToken),
  });

  const recordsQuery = useQuery({
    queryKey: [
      'admin-disposal-records',
      page,
      outcomeFilter,
      partnerIdFilter,
      verifiedDataFilter,
      fromDate,
      toDate,
    ],
    queryFn: () =>
      fetchAdminDisposalRecords(accessToken!, {
        page,
        limit: 20,
        outcomeStatus: outcomeFilter || undefined,
        partnerId: partnerIdFilter || undefined,
        isVerifiedData:
          verifiedDataFilter === 'all' ? undefined : verifiedDataFilter === 'true',
        from: fromDate || undefined,
        to: toDate || undefined,
      }),
    enabled: Boolean(accessToken),
  });

  const records = recordsQuery.data?.disposalRecords ?? [];
  const pagination = recordsQuery.data?.pagination;

  const handleExportCsv = () => {
    const csv = buildCsvDocument(
      [
        'Request Number',
        'Item Name',
        'Category',
        'Partner',
        'Outcome Status',
        'Actual Quantity',
        'Measured Weight (kg)',
        'Processing Method',
        'Reference Code',
        'Data Classification',
        'Handover Confirmed At',
      ],
      records.map((r) => [
        r.request.requestNumber,
        r.request.item.itemName,
        r.request.item.category.name,
        r.partner.organizationName,
        r.outcomeStatus,
        r.actualQuantity,
        r.weightKg ?? '',
        r.processingMethod ?? '',
        r.referenceCode ?? '',
        r.isVerifiedData ? 'Verified Partner Record' : 'Demo Seeded Record',
        r.handoverConfirmedAt,
      ]),
    );

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ecovolt-disposal-records-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-charcoal-900">Disposal Records Audit</h2>
          <p className="mt-1 text-sm text-charcoal-600">
            Review confirmed handovers, measured weights where weighed, processing methods, and demo vs verified data flags.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={records.length === 0}
          onClick={handleExportCsv}
        >
          <Download className="h-4 w-4" />
          Export Page CSV
        </Button>
      </div>

      <Card className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Select
          label="Outcome Status"
          value={outcomeFilter}
          onChange={(e) => {
            setOutcomeFilter(e.target.value as DisposalOutcome | '');
            setPage(1);
          }}
          options={[
            { value: '', label: 'All Outcomes' },
            ...ALL_DISPOSAL_OUTCOMES.map((o) => ({
              value: o,
              label: DISPOSAL_OUTCOME_META[o].label,
            })),
          ]}
        />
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
          label="Record Classification"
          value={verifiedDataFilter}
          onChange={(e) => {
            setVerifiedDataFilter(e.target.value as 'all' | 'true' | 'false');
            setPage(1);
          }}
          options={[
            { value: 'all', label: 'All Records' },
            { value: 'true', label: 'Verified Live Data' },
            { value: 'false', label: 'Demo Seeded Only' },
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
      </Card>

      {recordsQuery.isLoading ? (
        <Card className="space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-12 w-full" />
          ))}
        </Card>
      ) : recordsQuery.error ? (
        <Card className="border-red-200 bg-red-50">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 text-red-700" />
              <div>
                <h3 className="text-sm font-semibold text-red-900">
                  Unable to load disposal records
                </h3>
                <p className="mt-1 text-sm text-red-800">
                  {recordsQuery.error instanceof Error
                    ? recordsQuery.error.message
                    : 'Please try again.'}
                </p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => void recordsQuery.refetch()}>
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </div>
        </Card>
      ) : records.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FileCheck2 className="h-6 w-6" />}
            title="No disposal records recorded"
            description="Disposal records are created when verified partners confirm physical handover of items."
          />
        </Card>
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-surface-border text-sm">
              <thead className="bg-surface-canvas text-left text-xs font-semibold uppercase tracking-wide text-charcoal-600">
                <tr>
                  <th className="px-4 py-3">Request / Item</th>
                  <th className="px-4 py-3">Partner</th>
                  <th className="px-4 py-3">Outcome</th>
                  <th className="px-4 py-3">Qty / Weight</th>
                  <th className="px-4 py-3">Ref & Method</th>
                  <th className="px-4 py-3">Confirmed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border bg-white">
                {records.map((rec) => {
                  const outcomeMeta = DISPOSAL_OUTCOME_META[rec.outcomeStatus];
                  return (
                    <tr key={rec.id} className="hover:bg-surface-canvas/60">
                      <td className="px-4 py-3">
                        <Link
                          to={`/admin/requests/${rec.requestId}`}
                          className="font-mono text-xs font-bold text-forest-900 hover:underline"
                        >
                          {rec.request.requestNumber}
                        </Link>
                        <p className="font-medium text-charcoal-900">{rec.request.item.itemName}</p>
                        <p className="text-xs text-charcoal-500">
                          {rec.request.item.category.name}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-charcoal-900">
                          {rec.partner.organizationName}
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          <Badge tone={rec.isVerifiedData ? 'success' : 'info'}>
                            {rec.isVerifiedData ? 'Verified Data' : 'Demo Record'}
                          </Badge>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={outcomeMeta.tone}>{outcomeMeta.label}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-charcoal-700">
                        <p>
                          Qty: <strong>{rec.actualQuantity}</strong>
                        </p>
                        <p>
                          Weight:{' '}
                          <strong>{rec.weightKg != null ? `${rec.weightKg} kg` : '—'}</strong>
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-charcoal-600">
                        <p className="font-mono">{rec.referenceCode ?? '—'}</p>
                        <p>{rec.processingMethod ?? 'Standard handover logged'}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-charcoal-600">
                        <p>{formatDisplayDateTime(rec.handoverConfirmedAt)}</p>
                        <p className="text-[11px] text-charcoal-400">
                          by {rec.confirmedBy.profile?.fullName ?? rec.confirmedBy.email}
                        </p>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-charcoal-600">
          <span>
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} records)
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
  );
}
