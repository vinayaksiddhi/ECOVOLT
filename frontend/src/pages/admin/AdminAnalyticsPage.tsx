import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  BarChart3,
  Download,
  Info,
  RefreshCw,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { buildCsvDocument } from '../../components/admin/adminUtils';
import { VERIFICATION_STATUS_META } from '../../components/recycler/recyclerUtils';
import { Badge, Button, Card, CardHeader, EmptyState, Skeleton } from '../../components/ui';
import { useAuth } from '../../context/useAuth';
import { fetchAdminAnalytics } from '../../lib/api';

export function AdminAnalyticsPage() {
  const { accessToken } = useAuth();

  const analyticsQuery = useQuery({
    queryKey: ['admin-analytics'],
    queryFn: () => fetchAdminAnalytics(accessToken!),
    enabled: Boolean(accessToken),
  });

  const analytics = analyticsQuery.data;

  const handleExportReport = () => {
    if (!analytics) return;
    const csv = buildCsvDocument(
      ['Metric Group', 'Label', 'Total Count', 'Completed / Extra'],
      [
        ['Summary', 'Total Users', analytics.summary.totalUsers, `Active: ${analytics.summary.activeUsers}`],
        ['Summary', 'Total Requests', analytics.summary.totalRequests, `Completed: ${analytics.summary.completedHandovers}`],
        ['Summary', 'Verified Partners', analytics.summary.verifiedPartners, `Demo Partners: ${analytics.summary.demoPartners}`],
        ['Summary', 'Verified Disposal Records', analytics.summary.verifiedDisposalRecords, ''],
        ...analytics.requestsByCategory.map((c) => [
          'Category',
          c.categoryName,
          c.count,
          c.isBatteryCategory ? 'Battery Pathway' : 'Standard E-Waste',
        ]),
        ...analytics.partnerActivity.map((p) => [
          'Partner',
          p.organizationName,
          p.totalRequests,
          `Completed: ${p.completedRequests}; Status: ${p.verificationStatus}${p.isDemo ? ' (Demo)' : ''}`,
        ]),
      ],
    );

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ecovolt-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (analyticsQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-56" />
        <div className="grid gap-4 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <Skeleton className="h-4 w-24" />
              <Skeleton className="mt-3 h-8 w-16" />
            </Card>
          ))}
        </div>
        <Card>
          <Skeleton className="h-72 w-full" />
        </Card>
      </div>
    );
  }

  if (analyticsQuery.error || !analytics) {
    return (
      <Card className="border-red-200 bg-red-50">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 text-red-700" />
            <div>
              <h3 className="text-sm font-semibold text-red-900">Unable to load analytics</h3>
              <p className="mt-1 text-sm text-red-800">
                {analyticsQuery.error instanceof Error
                  ? analyticsQuery.error.message
                  : 'Please try again.'}
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => void analyticsQuery.refetch()}>
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      </Card>
    );
  }

  const { summary, requestsByCategory, monthlyTrends, partnerActivity, methodologyNote } =
    analytics;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-charcoal-900">Analytics & Reports</h2>
          <p className="mt-1 text-sm text-charcoal-600">
            Live PostgreSQL aggregations across users, categories, disposal requests, and partner handovers.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={handleExportReport}>
          <Download className="h-4 w-4" />
          Export Report CSV
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">
            Total Users
          </p>
          <p className="mt-2 text-3xl font-bold text-charcoal-900">{summary.totalUsers}</p>
          <p className="mt-1 text-xs text-charcoal-500">Active: {summary.activeUsers}</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">
            Total Requests
          </p>
          <p className="mt-2 text-3xl font-bold text-charcoal-900">{summary.totalRequests}</p>
          <p className="mt-1 text-xs text-charcoal-500">
            Rejected/Cancelled: {summary.rejectedRequests + summary.cancelledRequests}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">
            Pending Review
          </p>
          <p className="mt-2 text-3xl font-bold text-charcoal-900">{summary.pendingRequests}</p>
          <p className="mt-1 text-xs text-charcoal-500">In progress: {summary.activeRequests}</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">
            Completed Handovers
          </p>
          <p className="mt-2 text-3xl font-bold text-forest-900">
            {summary.completedHandovers}
          </p>
          <p className="mt-1 text-xs text-charcoal-500">
            Verified logs: {summary.verifiedDisposalRecords}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">
            Verified Partners
          </p>
          <p className="mt-2 text-3xl font-bold text-charcoal-900">
            {summary.verifiedPartners}
          </p>
          <p className="mt-1 text-xs text-charcoal-500">
            Pending: {summary.pendingPartners} • Demo: {summary.demoPartners}
          </p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Requests by E-Waste Category"
            description="Volume grouped by PostgreSQL EwasteCategory."
          />
          {requestsByCategory.every((c) => c.count === 0) ? (
            <EmptyState
              icon={<BarChart3 className="h-6 w-6" />}
              title="No category request data yet"
              description="Submit disposal requests to view category volumes."
            />
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={requestsByCategory}
                  margin={{ top: 10, right: 12, left: -12, bottom: 40 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="categoryName"
                    tick={{ fontSize: 11, fill: '#334155' }}
                    angle={-25}
                    textAnchor="end"
                    interval={0}
                  />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#334155' }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Requests" fill="#14532D" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Monthly Request & Completion Trends"
            description="Requests created vs completed handovers grouped by YYYY-MM."
          />
          {monthlyTrends.length === 0 ? (
            <EmptyState
              icon={<BarChart3 className="h-6 w-6" />}
              title="No monthly request trends yet"
              description="Monthly trend points appear automatically as disposal requests are logged."
            />
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={monthlyTrends}
                  margin={{ top: 10, right: 12, left: -12, bottom: 10 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#334155' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#334155' }} />
                  <Tooltip />
                  <Legend />
                  <Area
                    type="monotone"
                    dataKey="totalRequests"
                    name="Submitted Requests"
                    stroke="#14532D"
                    fill="#DCFCE7"
                  />
                  <Area
                    type="monotone"
                    dataKey="completedRequests"
                    name="Completed Handovers"
                    stroke="#059669"
                    fill="#A7F3D0"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Partner Activity Breakdown"
          description="Requests handled and completed per registered recycler facility."
        />
        {partnerActivity.length === 0 ? (
          <EmptyState
            icon={<BarChart3 className="h-6 w-6" />}
            title="No partner records found"
            description="Provision or seed partner facilities to review partner metrics."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-surface-border text-sm">
              <thead className="bg-surface-canvas text-left text-xs font-semibold uppercase tracking-wide text-charcoal-600">
                <tr>
                  <th className="px-4 py-3">Partner Facility</th>
                  <th className="px-4 py-3">Standing</th>
                  <th className="px-4 py-3">Total Requests</th>
                  <th className="px-4 py-3">Active</th>
                  <th className="px-4 py-3">Completed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border bg-white">
                {partnerActivity.map((p) => {
                  const meta = VERIFICATION_STATUS_META[p.verificationStatus];
                  return (
                    <tr key={p.partnerId}>
                      <td className="px-4 py-3 font-medium text-charcoal-900">
                        {p.organizationName}{' '}
                        <span className="text-xs font-normal text-charcoal-500">({p.city})</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                          {p.isDemo && <Badge tone="info">Demo</Badge>}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-charcoal-900">
                        {p.totalRequests}
                      </td>
                      <td className="px-4 py-3 text-charcoal-700">{p.activeRequests}</td>
                      <td className="px-4 py-3 font-semibold text-forest-900">
                        {p.completedRequests}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="flex items-start gap-3 rounded-xl border border-surface-border bg-white p-4 text-xs text-charcoal-700">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-forest-900" />
        <p>
          <strong className="text-charcoal-900">Methodology & Integrity Notice: </strong>
          {methodologyNote}
        </p>
      </div>
    </div>
  );
}
