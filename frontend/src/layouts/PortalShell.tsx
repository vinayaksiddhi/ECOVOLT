import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Bell, LogOut, Menu, Recycle, X } from 'lucide-react';
import { Badge, Button, type BadgeTone } from '../components/ui';
import { formatUnreadBadgeCount } from '../components/notifications/notificationUtils';
import { useAuth } from '../context/useAuth';
import { fetchUnreadNotificationCount } from '../lib/api';
import { cn } from '../lib/cn';

export interface PortalNavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  end?: boolean;
}

interface PortalShellProps {
  portalTitle: string;
  roleLabel: string;
  roleTone: BadgeTone;
  navItems: PortalNavItem[];
}

export function PortalShell({ portalTitle, roleLabel, roleTone, navItems }: PortalShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, accessToken, signOut } = useAuth();
  const navigate = useNavigate();

  const notificationsPath =
    user?.role === 'CITIZEN'
      ? '/dashboard/notifications'
      : user?.role === 'RECYCLER'
        ? '/recycler/notifications'
        : user?.role === 'ADMIN'
          ? '/admin/notifications'
          : null;

  const unreadQuery = useQuery({
    queryKey: ['notifications-unread-count'],
    queryFn: () => fetchUnreadNotificationCount(accessToken!),
    enabled: Boolean(accessToken && notificationsPath),
    staleTime: 15_000,
  });

  const unreadBadge = formatUnreadBadgeCount(unreadQuery.data?.unreadCount);

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  const displayName = user?.profile?.fullName ?? user?.email ?? 'Authenticated User';

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-surface-border px-5">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-forest-900 text-white">
            <Recycle className="h-4 w-4" />
          </span>
          <span className="text-base font-bold text-forest-900">E-Cycle</span>
        </Link>
        <button
          type="button"
          className="rounded-lg p-1.5 text-charcoal-500 hover:bg-surface-muted lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="border-b border-surface-border px-5 py-3">
        <p className="text-xs font-medium uppercase tracking-wider text-charcoal-500">{portalTitle}</p>
        <p className="mt-1 truncate text-sm font-semibold text-charcoal-900">{displayName}</p>
        <Badge tone={roleTone} className="mt-1.5">
          {roleLabel}
        </Badge>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label={`${portalTitle} navigation`}>
        {navItems.map((item) => {
          const isNotificationLink =
            item.to === '/dashboard/notifications' ||
            item.to === '/recycler/notifications' ||
            item.to === '/admin/notifications';
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-forest-900 text-white'
                    : 'text-charcoal-700 hover:bg-surface-muted hover:text-charcoal-900',
                )
              }
            >
              <span className="flex items-center gap-3">
                <span className="shrink-0">{item.icon}</span>
                <span>{item.label}</span>
              </span>
              {isNotificationLink && unreadBadge && (
                <span className="rounded-full bg-emeraldBrand-600 px-2 py-0.5 text-[11px] font-bold text-white">
                  {unreadBadge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="space-y-2 border-t border-surface-border p-4 text-xs text-charcoal-500">
        <Link to="/" className="block font-medium text-forest-900 hover:underline">
          ← Back to Public Site
        </Link>
        <Button
          variant="outline"
          size="sm"
          className="w-full justify-start"
          onClick={() => void handleSignOut()}
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-surface-canvas text-charcoal-900">
      <aside className="hidden w-64 shrink-0 border-r border-surface-border bg-white lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 w-72 bg-white shadow-xl">{sidebarContent}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-surface-border bg-white px-3 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              className="shrink-0 rounded-lg p-2 text-charcoal-700 hover:bg-surface-muted lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate text-sm font-semibold text-charcoal-900 sm:text-base">
              {portalTitle}
            </h1>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {notificationsPath && (
              <Link
                to={notificationsPath}
                aria-label={
                  unreadBadge
                    ? `Notifications (${unreadBadge} unread)`
                    : 'Notifications'
                }
                className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-surface-border bg-white text-charcoal-700 transition-colors hover:bg-surface-muted hover:text-forest-900"
              >
                <Bell className="h-4 w-4" />
                {unreadBadge && (
                  <span className="absolute -right-1.5 -top-1.5 flex min-w-[18px] items-center justify-center rounded-full bg-emeraldBrand-600 px-1 text-[10px] font-bold leading-4 text-white">
                    {unreadBadge}
                  </span>
                )}
              </Link>
            )}
            <span className="hidden text-xs text-charcoal-500 md:inline">{user?.email}</span>
            <Badge tone={roleTone} className="shrink-0">
              {roleLabel}
            </Badge>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
