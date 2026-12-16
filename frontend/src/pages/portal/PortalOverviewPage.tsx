import { useQuery } from '@tanstack/react-query';
import { Badge, Card, CardHeader, EmptyState, Skeleton } from '../../components/ui';
import { fetchHealth } from '../../lib/api';

export function PortalOverviewPage({
  title,
  subtitle,
  phaseTarget,
}: {
  title: string;
  subtitle: string;
  phaseTarget: string;
}) {
  const healthQuery = useQuery({
    queryKey: ['backend-health'],
    queryFn: fetchHealth,
    retry: 1,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold text-charcoal-900">{title}</h2>
          <p className="mt-1 text-sm text-charcoal-500">{subtitle}</p>
        </div>
        <Badge tone="info">{phaseTarget}</Badge>
      </div>

      <Card>
        <CardHeader
          title="Backend & Database Connectivity"
          description="Live status reported by Express API /health"
        />
        {healthQuery.isLoading ? (
          <Skeleton className="h-8 w-56" />
        ) : healthQuery.isError ? (
          <Badge tone="danger">Backend API offline — start backend server on port 4000</Badge>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Badge tone="success">Backend: {healthQuery.data?.status}</Badge>
            <Badge tone={healthQuery.data?.database === 'connected' ? 'success' : 'warning'}>
              PostgreSQL: {healthQuery.data?.database}
            </Badge>
          </div>
        )}
      </Card>

      <EmptyState
        title="Database-Backed Module Pending"
        description={`This view is part of the Phase 1 layout foundation. Real PostgreSQL data and role-guarded API integration will be connected in ${phaseTarget}.`}
      />
    </div>
  );
}
