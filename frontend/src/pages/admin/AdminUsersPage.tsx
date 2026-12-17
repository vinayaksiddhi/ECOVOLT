import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Mail,
  RefreshCw,
  Search,
  UserCheck,
  UserCog,
  UserX,
  Users,
} from 'lucide-react';
import { ONBOARDING_STATE_META, USER_ROLE_META } from '../../components/admin/adminUtils';
import { formatDisplayDate } from '../../components/citizen/requestUtils';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Input,
  Select,
  Skeleton,
  useToast,
} from '../../components/ui';
import { useAuth } from '../../context/useAuth';
import {
  ApiError,
  fetchAdminUsers,
  resendAdminInvite,
  updateAdminUserStatus,
} from '../../lib/api';
import type { AdminUserRow } from '../../types/admin';
import type { UserRole } from '../../types/auth';

export function AdminUsersPage() {
  const { accessToken, user: currentUser } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'true' | 'false'>('all');
  const [page, setPage] = useState(1);

  const [confirmTarget, setConfirmTarget] = useState<AdminUserRow | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [resendingId, setResendingId] = useState<string | null>(null);

  const usersQuery = useQuery({
    queryKey: ['admin-users', page, roleFilter, activeFilter, search.trim()],
    queryFn: () =>
      fetchAdminUsers(accessToken!, {
        page,
        limit: 20,
        role: roleFilter || undefined,
        isActive: activeFilter === 'all' ? undefined : activeFilter === 'true',
        search: search.trim() || undefined,
      }),
    enabled: Boolean(accessToken),
  });

  const users = usersQuery.data?.users ?? [];
  const pagination = usersQuery.data?.pagination;

  const handleConfirmToggle = async () => {
    if (!accessToken || !confirmTarget || isUpdating) return;
    setIsUpdating(true);
    const nextActive = !confirmTarget.isActive;
    try {
      await updateAdminUserStatus(accessToken, confirmTarget.id, nextActive);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-analytics'] }),
      ]);
      showToast(
        `${confirmTarget.email} has been ${nextActive ? 'activated' : 'deactivated'}.`,
        'success',
      );
      setConfirmTarget(null);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to update account status.';
      showToast(msg, 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleResendInvite = async (row: AdminUserRow) => {
    if (!accessToken || resendingId) return;
    setResendingId(row.id);
    try {
      const res = await resendAdminInvite(accessToken, row.id);
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      showToast(`Activation email re-sent to ${res.email}.`, 'success');
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to resend invitation email.';
      showToast(msg, 'error');
    } finally {
      setResendingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-charcoal-900">User Management</h2>
          <p className="mt-1 text-sm text-charcoal-600">
            Inspect Citizen, Recycler, and Administrator accounts, verification states, and access
            status.
          </p>
        </div>
        <Link to="/admin/admins">
          <Button variant="outline" size="sm">
            <UserCog className="h-4 w-4" />
            Manage Administrators
          </Button>
        </Link>
      </div>

      <Card className="grid gap-3 md:grid-cols-4">
        <div className="md:col-span-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-charcoal-400" />
            <Input
              aria-label="Search users"
              placeholder="Search by full name or email..."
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
          aria-label="Filter by role"
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value as UserRole | '');
            setPage(1);
          }}
          options={[
            { value: '', label: 'All Roles' },
            { value: 'CITIZEN', label: 'Citizens' },
            { value: 'RECYCLER', label: 'Recyclers' },
            { value: 'ADMIN', label: 'Administrators' },
          ]}
        />
        <Select
          aria-label="Filter by account status"
          value={activeFilter}
          onChange={(e) => {
            setActiveFilter(e.target.value as 'all' | 'true' | 'false');
            setPage(1);
          }}
          options={[
            { value: 'all', label: 'All Statuses' },
            { value: 'true', label: 'Active Only' },
            { value: 'false', label: 'Deactivated Only' },
          ]}
        />
      </Card>

      {usersQuery.isLoading ? (
        <Card className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </Card>
      ) : usersQuery.error ? (
        <Card className="border-red-200 bg-red-50">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 text-red-700" />
              <div>
                <h3 className="text-sm font-semibold text-red-900">Unable to load users</h3>
                <p className="mt-1 text-sm text-red-800">
                  {usersQuery.error instanceof Error ? usersQuery.error.message : 'Please try again.'}
                </p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => void usersQuery.refetch()}>
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </div>
        </Card>
      ) : users.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Users className="h-6 w-6" />}
            title="No matching user accounts"
            description="Adjust search terms or filters to view accounts."
          />
        </Card>
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-surface-border text-sm">
              <thead className="bg-surface-canvas text-left text-xs font-semibold uppercase tracking-wide text-charcoal-600">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Partner / Location</th>
                  <th className="px-4 py-3">Activity</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border bg-white">
                {users.map((row) => {
                  const roleMeta = USER_ROLE_META[row.role];
                  const onboardingMeta = row.authStatus
                    ? ONBOARDING_STATE_META[row.authStatus.onboardingState]
                    : null;
                  const canResend =
                    Boolean(row.authStatus) && !row.authStatus?.emailConfirmed && !row.isDemo;
                  const isSelf = currentUser?.id === row.id;
                  return (
                    <tr key={row.id} className="hover:bg-surface-canvas/60">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-charcoal-900">
                          {row.profile?.fullName ?? 'Unnamed Account'}
                          {isSelf && (
                            <span className="ml-2 text-xs font-normal text-charcoal-500">
                              (You)
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-charcoal-500">{row.email}</p>
                        <p className="text-[11px] text-charcoal-400">
                          Joined {formatDisplayDate(row.createdAt)}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone={roleMeta.tone}>{roleMeta.label}</Badge>
                          {row.isDemo && <Badge tone="info">Demo</Badge>}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-charcoal-600">
                        {row.partner
                          ? row.partner.organizationName
                          : row.profile?.city
                            ? `${row.profile.city}${row.profile.state ? `, ${row.profile.state}` : ''}`
                            : '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-charcoal-600">
                        {row._count
                          ? `${row._count.ewasteRequests} requests • ${row._count.ewasteItems} items`
                          : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {onboardingMeta ? (
                            <Badge tone={onboardingMeta.tone}>{onboardingMeta.label}</Badge>
                          ) : (
                            <Badge tone={row.isActive ? 'success' : 'danger'}>
                              {row.isActive ? 'Active' : 'Disabled'}
                            </Badge>
                          )}
                          {onboardingMeta && !row.isActive && (
                            <Badge tone="danger">Disabled</Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          {canResend && (
                            <Button
                              size="sm"
                              variant="outline"
                              isLoading={resendingId === row.id}
                              onClick={() => void handleResendInvite(row)}
                            >
                              <Mail className="h-3.5 w-3.5" />
                              Resend Invite
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant={row.isActive ? 'outline' : 'primary'}
                            disabled={isSelf && row.isActive}
                            title={
                              isSelf && row.isActive
                                ? 'Administrators cannot deactivate their own account'
                                : undefined
                            }
                            onClick={() => setConfirmTarget(row)}
                          >
                            {row.isActive ? (
                              <>
                                <UserX className="h-3.5 w-3.5" />
                                Deactivate
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-3.5 w-3.5" />
                                Activate
                              </>
                            )}
                          </Button>
                        </div>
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
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} users)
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

      <ConfirmDialog
        isOpen={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={() => void handleConfirmToggle()}
        title={
          confirmTarget?.isActive ? 'Deactivate User Account?' : 'Reactivate User Account?'
        }
        message={
          confirmTarget?.isActive
            ? `Deactivating ${confirmTarget.email} blocks API access until reactivated by an administrator.`
            : `Reactivating ${confirmTarget?.email ?? ''} restores platform access.`
        }
        confirmLabel={confirmTarget?.isActive ? 'Deactivate Account' : 'Activate Account'}
        variant={confirmTarget?.isActive ? 'danger' : 'primary'}
        isLoading={isUpdating}
      />
    </div>
  );
}
