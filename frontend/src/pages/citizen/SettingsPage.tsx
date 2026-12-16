import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  LogOut,
  Mail,
  Settings,
  ShieldCheck,
  UserCog,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import {
  changePasswordSchema,
  type ChangePasswordValues,
} from '../../components/citizen/profileSchemas';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  Input,
  Skeleton,
  useToast,
} from '../../components/ui';
import { useAuth } from '../../context/useAuth';

export function SettingsPage() {
  const { user, isLoading, isSupabaseReady, updatePassword, requestPasswordReset, signOut } =
    useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [signOutDialogOpen, setSignOutDialogOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const pwLockRef = useRef(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
  });

  const onSubmitPassword = async (values: ChangePasswordValues) => {
    if (pwLockRef.current || isSubmitting) return;
    setPwError(null);
    setPwSuccess(false);
    pwLockRef.current = true;

    try {
      await updatePassword(values.newPassword);
      setPwSuccess(true);
      reset();
      showToast('Password updated successfully.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to update password.';
      setPwError(msg);
      showToast(msg, 'error');
    } finally {
      pwLockRef.current = false;
    }
  };

  const handleSendResetEmail = async () => {
    if (!user?.email || isSendingReset) return;
    setPwError(null);
    setIsSendingReset(true);
    try {
      await requestPasswordReset(user.email);
      setResetSent(true);
      showToast('Password recovery email sent.', 'info');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send recovery email.';
      setPwError(msg);
      showToast(msg, 'error');
    } finally {
      setIsSendingReset(false);
    }
  };

  const handleConfirmSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOut();
      setSignOutDialogOpen(false);
      navigate('/login', { replace: true });
    } finally {
      setIsSigningOut(false);
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <Skeleton className="h-10 w-64" />
        <Card className="space-y-3">
          <Skeleton className="h-20 w-full" />
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <Badge tone="forest">Citizen Account</Badge>
          <h1 className="mt-2 text-2xl font-bold text-charcoal-900">Account Settings</h1>
          <p className="mt-1 text-sm text-charcoal-600">
            Manage your authentication credentials, review account status, and control your active
            session.
          </p>
        </div>

        <div className="flex gap-2">
          <Link to="/dashboard/profile">
            <Button size="sm" variant="outline">
              <UserCog className="h-3.5 w-3.5" />
              Profile
            </Button>
          </Link>
          <Link to="/dashboard/settings">
            <Button size="sm" variant="primary">
              <Settings className="h-3.5 w-3.5" />
              Settings
            </Button>
          </Link>
        </div>
      </div>

      {/* Account Info */}
      <Card>
        <CardHeader
          title="Account Information"
          description="Authoritative role and account status stored in PostgreSQL."
        />
        <div className="grid gap-4 rounded-xl border border-surface-border bg-surface-canvas p-4 text-sm sm:grid-cols-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">Email</p>
            <p className="mt-1 break-all font-medium text-charcoal-900">
              {user?.email ?? 'Unavailable'}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">Role</p>
            <div className="mt-1">
              <Badge tone="forest">{user?.role ?? 'CITIZEN'}</Badge>
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">
              Account Status
            </p>
            <div className="mt-1">
              <Badge tone={user?.isActive ? 'success' : 'danger'}>
                {user?.isActive ? 'Active' : 'Disabled'}
              </Badge>
            </div>
          </div>
        </div>
        <p className="mt-3 flex items-start gap-2 text-xs text-charcoal-500">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-forest-900" />
          <span>
            Role permissions are enforced server-side. Citizen accounts cannot self-assign Recycler
            or Administrator privileges.
          </span>
        </p>
      </Card>

      {/* Password Security */}
      <Card>
        <CardHeader
          title="Password &amp; Recovery"
          description="Update your password directly through Supabase Auth or request a recovery email."
        />

        {pwSuccess && (
          <div
            role="status"
            className="mb-4 flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>Your password has been updated.</span>
          </div>
        )}

        {resetSent && (
          <div
            role="status"
            className="mb-4 flex items-center gap-2.5 rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900"
          >
            <Mail className="h-4 w-4 shrink-0 text-sky-700" />
            <span>A password recovery link has been sent to {user?.email}.</span>
          </div>
        )}

        {pwError && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
            <span>{pwError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmitPassword)} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="New Password"
              type="password"
              placeholder="At least 8 characters"
              autoComplete="new-password"
              error={errors.newPassword?.message}
              {...register('newPassword')}
            />
            <Input
              label="Confirm New Password"
              type="password"
              placeholder="Re-enter new password"
              autoComplete="new-password"
              error={errors.confirmPassword?.message}
              {...register('confirmPassword')}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-border pt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              isLoading={isSendingReset}
              disabled={!isSupabaseReady || !user?.email}
              onClick={() => void handleSendResetEmail()}
            >
              <Mail className="h-3.5 w-3.5" />
              Send Recovery Email
            </Button>

            <Button type="submit" isLoading={isSubmitting} disabled={!isSupabaseReady}>
              <KeyRound className="h-4 w-4" />
              Update Password
            </Button>
          </div>
        </form>
      </Card>

      {/* Session Sign Out */}
      <Card>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-charcoal-900">Session Management</h2>
            <p className="mt-1 text-xs text-charcoal-600">
              Sign out of your E-Cycle session on this device.
            </p>
          </div>
          <Button variant="danger" onClick={() => setSignOutDialogOpen(true)}>
            <LogOut className="h-4 w-4" />
            Sign Out
          </Button>
        </div>
      </Card>

      <ConfirmDialog
        isOpen={signOutDialogOpen}
        onClose={() => setSignOutDialogOpen(false)}
        onConfirm={() => void handleConfirmSignOut()}
        title="Sign out of E-Cycle?"
        message="You will need to sign in again to submit or track disposal requests."
        confirmLabel="Sign Out"
        variant="danger"
        isLoading={isSigningOut}
      />
    </div>
  );
}
