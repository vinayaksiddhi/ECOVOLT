import {
  Bell,
  Building2,
  CalendarClock,
  CheckSquare,
  Inbox,
  LayoutDashboard,
  PackageCheck,
  RefreshCw,
} from 'lucide-react';
import { PortalShell, type PortalNavItem } from './PortalShell';

const recyclerNavItems: PortalNavItem[] = [
  { to: '/recycler', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  { to: '/recycler/incoming', label: 'Incoming Requests', icon: <Inbox className="h-4 w-4" /> },
  { to: '/recycler/accepted', label: 'Accepted Requests', icon: <CheckSquare className="h-4 w-4" /> },
  { to: '/recycler/schedule', label: 'Pickup Schedule', icon: <CalendarClock className="h-4 w-4" /> },
  { to: '/recycler/collection', label: 'Collection Management', icon: <PackageCheck className="h-4 w-4" /> },
  { to: '/recycler/processing', label: 'Processing Updates', icon: <RefreshCw className="h-4 w-4" /> },
  { to: '/recycler/notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" /> },
  { to: '/recycler/profile', label: 'Partner Profile', icon: <Building2 className="h-4 w-4" /> },
];

export function RecyclerLayout() {
  return (
    <PortalShell
      portalTitle="Recycler Partner Portal"
      roleLabel="Authorised Partner"
      roleTone="info"
      navItems={recyclerNavItems}
    />
  );
}
