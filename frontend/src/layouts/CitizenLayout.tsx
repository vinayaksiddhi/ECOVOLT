import {
  Bell,
  BookOpen,
  ClipboardList,
  LayoutDashboard,
  MapPin,
  PlusCircle,
  Settings,
  UserCog,
} from 'lucide-react';
import { PortalShell, type PortalNavItem } from './PortalShell';

const citizenNavItems: PortalNavItem[] = [
  { to: '/dashboard', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  { to: '/dashboard/raise-request', label: 'Raise Disposal Request', icon: <PlusCircle className="h-4 w-4" /> },
  { to: '/dashboard/requests', label: 'My Requests', icon: <ClipboardList className="h-4 w-4" /> },
  { to: '/dashboard/recyclers', label: 'Find Recyclers', icon: <MapPin className="h-4 w-4" /> },
  { to: '/dashboard/disposal-guide', label: 'Disposal Guide', icon: <BookOpen className="h-4 w-4" /> },
  { to: '/dashboard/notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" /> },
  { to: '/dashboard/profile', label: 'Profile', icon: <UserCog className="h-4 w-4" /> },
  { to: '/dashboard/settings', label: 'Settings', icon: <Settings className="h-4 w-4" /> },
];

export function CitizenLayout() {
  return (
    <PortalShell
      portalTitle="Citizen Portal"
      roleLabel="Citizen"
      roleTone="forest"
      navItems={citizenNavItems}
    />
  );
}
