import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Database,
  LogOut,
  RefreshCw,
  Server,
  ShieldCheck,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { formatDisplayDateTime } from '../../components/citizen/requestUtils';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  Skeleton,
} from '../../components/ui';
import { useAuth } from '../../context/useAuth';
import { fetchAdminSystemStatus, fetchHealth } from '../../lib/api';

export function AdminSystemSettingsPage() {
  const { accessToken, user, signOut } = useAuth();
  const navigate = useNavigate();
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const healthQuery = useQuery({
    queryKey: ['health-check'],
    queryFn: () => fetchHealth(),
  });

  const statusQuery = useQuery({
    queryKey: ['admin-system-status'],
    queryFn: () => fetchAdminSystemStatus(accessToken!),
    enabled: Boolean(accessToken),
  });

  const system = statusQuery.data?.system;
  const health = healthQuery.data;

  const handleConfirmSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOut();
      navigate('/login');
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-charcoal-900">System Settings & Status</h2>
        <p className="mt-1 text-sm text-charcoal-600">
          Live server health, PostgreSQL table inventory, Supabase auth configuration status, and security safeguards.
        </p>
      </div>

      {statusQuery.isLoading || healthQuery.isLoading ? (
        <Card className="space-y-3">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-24 w-full" />
        </Card>
      ) : statusQuery.error ? (
        <Card className="border-red-200 bg-red-50">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 text-red-700" />
              <div>
                <h3 className="text-sm font-semibold text-red-900">
                  Unable to load system status
                </h3>
                <p className="mt-1 text-sm text-red-800">
                  {statusQuery.error instanceof Error
                    ? statusQuery.error.message
                    : 'Please try again.'}
                </p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => void statusQuery.refetch()}>
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </div>
        </Card>
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="space-y-3">
              <CardHeader
                title="Runtime & Database Health"
                action={<Server className="h-4 w-4 text-forest-900" />}
              />
              <div className="space-y-2 text-sm text-charcoal-700">
                <div className="flex items-center justify-between border-b border-surface-border pb-2">
                  <span>API Status</span>
                  <Badge tone={health?.status === 'ok' ? 'success' : 'warning'}>
                    {health?.status ?? 'unknown'}
                  </Badge>
                </div>
                <div className="flex items-center justify-between border-b border-surface-border pb-2">
                  <span>PostgreSQL Connection</span>
                  <Badge tone={system?.databaseStatus === 'connected' ? 'success' : 'danger'}>
                    {system?.databaseStatus ?? 'unknown'}
                  </Badge>
                </div>
                <div className="flex items-center justify-between border-b border-surface-border pb-2">
                  <span>Supabase Auth & Storage</span>
                  <Badge tone={system?.supabaseConfigured ? 'success' : 'warning'}>
                    {system?.supabaseConfigured ? 'Configured' : 'Unconfigured'}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span>Environment</span>
                  <span className="font-mono text-xs font-semibold text-charcoal-900">
                    {system?.environment ?? 'unknown'}
                  </span>
                </div>
                {system?.timestamp && (
                  <p className="pt-1 text-xs text-charcoal-500">
                    Checked at {formatDisplayDateTime(system.timestamp)}
                  </p>
                )}
              </div>
            </Card>

            <Card className="space-y-3">
              <CardHeader
                title="PostgreSQL Entity Counts"
                action={<Database className="h-4 w-4 text-forest-900" />}
              />
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg border border-surface-border bg-surface-canvas p-3">
                  <p className="text-xs text-charcoal-500">Users</p>
                  <p className="mt-1 text-xl font-bold text-charcoal-900">
                    {system?.counts.users ?? 0}
                  </p>
                </div>
                <div className="rounded-lg border border-surface-border bg-surface-canvas p-3">
                  <p className="text-xs text-charcoal-500">Partners</p>
                  <p className="mt-1 text-xl font-bold text-charcoal-900">
                    {system?.counts.partners ?? 0}
                  </p>
                </div>
                <div className="rounded-lg border border-surface-border bg-surface-canvas p-3">
                  <p className="text-xs text-charcoal-500">Categories (Active / Total)</p>
                  <p className="mt-1 text-xl font-bold text-charcoal-900">
                    {system?.counts.activeCategories ?? 0} / {system?.counts.categories ?? 0}
                  </p>
                </div>
                <div className="rounded-lg border border-surface-border bg-surface-canvas p-3">
                  <p className="text-xs text-charcoal-500">Requests / Disposal Logs</p>
                  <p className="mt-1 text-xl font-bold text-charcoal-900">
                    {system?.counts.requests ?? 0} / {system?.counts.disposalRecords ?? 0}
                  </p>
                </div>
              </div>
            </Card>
          </div>

          <Card className="space-y-3">
            <CardHeader
              title="Platform Security & RBAC Boundaries"
              action={<ShieldCheck className="h-4 w-4 text-forest-900" />}
            />
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-charcoal-700">
              <li>
                All <code className="rounded bg-surface-canvas px-1 text-xs">/api/v1/admin/*</code> routes enforce server-side Supabase JWT validation and <code className="rounded bg-surface-canvas px-1 text-xs">ADMIN</code> role checks.
              </li>
              <li>
                Public registration (<code className="rounded bg-surface-canvas px-1 text-xs">/auth/sync-profile</code>) restricts new sign-ups strictly to <code className="rounded bg-surface-canvas px-1 text-xs">CITIZEN</code>; <code className="rounded bg-surface-canvas px-1 text-xs">RECYCLER</code> accounts are provisioned exclusively by administrators.
              </li>
              <li>
                Supabase service-role credentials are isolated to the backend environment and never included in the frontend bundle.
              </li>
            </ul>
          </Card>

          <Card className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-charcoal-900">
                Signed in as {user?.email ?? 'Administrator'}
              </p>
              <p className="text-xs text-charcoal-500">
                Sign out from your administrative session before leaving a shared workstation.
              </p>
            </div>
            <Button variant="danger" size="sm" onClick={() => setSignOutOpen(true)}>
              <LogOut className="h-4 w-4" />
              Sign Out
            </Button>
          </Card>
        </>
      )}

      <ConfirmDialog
        isOpen={signOutOpen}
        onClose={() => setSignOutOpen(false)}
        onConfirm={() => void handleConfirmSignOut()}
        title="Sign Out of Admin Portal?"
        message="You will need to re-authenticate with an authorised administrator account to continue."
        confirmLabel="Sign Out"
        variant="danger"
        isLoading={isSigningOut}
      />
    </div>
  );
}
