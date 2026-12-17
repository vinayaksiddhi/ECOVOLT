import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  Mail,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  UserCog,
  UserX,
} from 'lucide-react';
import {
  inviteAdminFormSchema,
  ONBOARDING_STATE_META,
  type InviteAdminFormValues,
} from '../../components/admin/adminUtils';
import { formatDisplayDate } from '../../components/citizen/requestUtils';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Input,
  Modal,
  Skeleton,
  useToast,
} from '../../components/ui';
import { useAuth } from '../../context/useAuth';
import {
  ApiError,
  fetchAdminUsers,
  provisionAdminAccount,
  resendAdminInvite,
  updateAdminUserStatus,
} from '../../lib/api';
import type { AdminUserRow } from '../../types/admin';

export function AdminAdminsPage() {
  const { accessToken, user: currentUser } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const submitLockRef = useRef(false);

  const [confirmTarget, setConfirmTarget] = useState<AdminUserRow | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [resendingId, setResendingId] = useState<string | null>(null);

  const adminsQuery = useQuery({
    queryKey: ['admin-admins', page, search.trim()],
    queryFn: () =>
      fetchAdminUsers(accessToken!, {
        page,
        limit: 20,
        role: 'ADMIN',
        search: search.trim() || undefined,
      }),
    enabled: Boolean(accessToken),
  });

  const admins = adminsQuery.data?.users ?? [];
  const pagination = adminsQuery.data?.pagination;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<InviteAdminFormValues>({
    resolver: zodResolver(inviteAdminFormSchema),
    defaultValues: {
      email: '',
      fullName: '',
      phone: '',
      city: '',
      state: '',
    },
  });

  useEffect(() => {
    if (inviteOpen) {
      setInviteError(null);
    }
  }, [inviteOpen]);

  const handleInviteSubmit = async (values: InviteAdminFormValues) => {
    if (submitLockRef.current || isSubmitting || !accessToken) return;
    submitLockRef.current = true;
    setInviteError(null);

    try {
      const response = await provisionAdminAccount(accessToken, {
        email: values.email.trim(),
        fullName: values.fullName.trim(),
        phone: values.phone?.trim() || null,
        city: values.city?.trim() || null,
        state: values.state?.trim() || null,
      });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-admins'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-analytics'] }),
      ]);

      showToast(
        response.invitationSent
          ? `Invitation email sent to ${response.user.email}.`
          : `Administrator access granted to ${response.user.email}.`,
        'success',
      );
      reset();
      setInviteOpen(false);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to invite administrator.';
      setInviteError(msg);
      showToast(msg, 'error');
    } finally {
      submitLockRef.current = false;
    }
  };

  const handleResendInvite = async (row: AdminUserRow) => {
    if (!accessToken || resendingId) return;
    setResendingId(row.id);
    try {
      const res = await resendAdminInvite(accessToken, row.id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-admins'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
      ]);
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

  const handleConfirmToggle = async () => {
    if (!accessToken || !confirmTarget || isUpdatingStatus) return;
    setIsUpdatingStatus(true);
    const nextActive = !confirmTarget.isActive;
    try {
      await updateAdminUserStatus(accessToken, confirmTarget.id, nextActive);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-admins'] }),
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
            : 'Unable to update administrator status.';
      showToast(msg, 'error');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-charcoal-900">Administrator Management</h2>
          <p className="mt-1 text-sm text-charcoal-600">
            Invite additional platform administrators via email confirmation and audit active admin
            accounts.
          </p>
        </div>
        <Button size="sm" onClick={() => setInviteOpen(true)}>
          <Plus className="h-4 w-4" />
          Invite Administrator
        </Button>
      </div>

      <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-charcoal-400" />
          <Input
            aria-label="Search administrators"
            placeholder="Search administrator name or email..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2 text-xs text-charcoal-600">
          <ShieldCheck className="h-4 w-4 text-forest-900" />
          <span>Invited admins confirm email and set their own password before signing in.</span>
        </div>
      </Card>

      {adminsQuery.isLoading ? (
        <Card className="space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-12 w-full" />
          ))}
        </Card>
      ) : adminsQuery.isError ? (
        <Card className="flex items-center justify-between gap-4 border-red-200 bg-red-50">
          <div className="flex items-center gap-3 text-sm text-red-800">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <span>Unable to load administrator directory.</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => void adminsQuery.refetch()}>
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </Card>
      ) : admins.length === 0 ? (
        <Card>
          <EmptyState
            icon={<UserCog className="h-6 w-6" />}
            title="No matching administrators"
            description="Adjust your search filter or invite a new administrator above."
          />
        </Card>
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-surface-border text-sm">
              <thead className="bg-surface-canvas text-left text-xs font-semibold uppercase tracking-wide text-charcoal-600">
                <tr>
                  <th className="px-4 py-3">Administrator</th>
                  <th className="px-4 py-3">Verification &amp; Onboarding</th>
                  <th className="px-4 py-3">Location / Phone</th>
                  <th className="px-4 py-3">Timeline</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border bg-white">
                {admins.map((row) => {
                  const isSelf = currentUser?.id === row.id;
                  const stateKey =
                    row.authStatus?.onboardingState ?? (row.isActive ? 'ACTIVE' : 'DISABLED');
                  const stateMeta = ONBOARDING_STATE_META[stateKey];
                  const canResend =
                    Boolean(row.authStatus) && !row.authStatus?.emailConfirmed && !row.isDemo;

                  return (
                    <tr key={row.id} className="hover:bg-surface-canvas/60">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-charcoal-900">
                          {row.profile?.fullName ?? 'Administrator'}
                          {isSelf && (
                            <span className="ml-2 text-xs font-normal text-charcoal-500">
                              (You)
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-charcoal-500">{row.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone={stateMeta.tone}>{stateMeta.label}</Badge>
                          {!row.isActive && stateKey !== 'DISABLED' && (
                            <Badge tone="danger">Disabled</Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-charcoal-600">
                        {row.profile?.city
                          ? `${row.profile.city}${row.profile.state ? `, ${row.profile.state}` : ''}`
                          : '—'}
                        {row.profile?.phone ? (
                          <p className="text-[11px] text-charcoal-500">{row.profile.phone}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-xs text-charcoal-600">
                        <p>Added {formatDisplayDate(row.createdAt)}</p>
                        {row.authStatus?.lastSignInAt ? (
                          <p className="text-[11px] text-charcoal-500">
                            Last sign-in {formatDisplayDate(row.authStatus.lastSignInAt)}
                          </p>
                        ) : row.authStatus?.invitedAt ? (
                          <p className="text-[11px] text-charcoal-500">
                            Invited {formatDisplayDate(row.authStatus.invitedAt)}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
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
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} administrators)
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

      <Modal
        isOpen={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite Platform Administrator"
        description="Sends a secure Supabase activation link to the recipient email. No temporary passwords are created."
      >
        <form onSubmit={(e) => void handleSubmit(handleInviteSubmit)(e)} className="space-y-4">
          <div className="rounded-lg border border-forest-100 bg-forest-50/70 px-3 py-2.5 text-xs text-forest-950">
            The invited administrator will receive an email linking to <code>/reset-password</code>{' '}
            to confirm their email address and choose their own password before signing into{' '}
            <code>/admin</code>.
          </div>

          <Input
            label="Full Name"
            placeholder="e.g. Ananya Rao"
            error={errors.fullName?.message}
            {...register('fullName')}
          />
          <Input
            label="Administrator Email"
            type="email"
            placeholder="admin@domain.com"
            error={errors.email?.message}
            {...register('email')}
          />

          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              label="Phone (optional)"
              placeholder="+91..."
              error={errors.phone?.message}
              {...register('phone')}
            />
            <Input
              label="City (optional)"
              placeholder="Bengaluru"
              error={errors.city?.message}
              {...register('city')}
            />
            <Input
              label="State (optional)"
              placeholder="Karnataka"
              error={errors.state?.message}
              {...register('state')}
            />
          </div>

          {inviteError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{inviteError}</span>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={isSubmitting}>
              Send Admin Invitation
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmTarget)}
        title={confirmTarget?.isActive ? 'Deactivate Administrator?' : 'Activate Administrator?'}
        message={
          confirmTarget
            ? confirmTarget.isActive
              ? `${confirmTarget.email} will immediately lose access to administrative routes and APIs.`
              : `Restore platform administrator access for ${confirmTarget.email}?`
            : ''
        }
        confirmLabel={confirmTarget?.isActive ? 'Deactivate Admin' : 'Activate Admin'}
        isLoading={isUpdatingStatus}
        onClose={() => setConfirmTarget(null)}
        onConfirm={() => void handleConfirmToggle()}
      />
    </div>
  );
}
