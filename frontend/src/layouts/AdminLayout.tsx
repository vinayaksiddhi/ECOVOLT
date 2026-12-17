import {
  BarChart3,
  Bell,
  Building2,
  ClipboardList,
  FileCheck2,
  FolderTree,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  UserCog,
  Users,
} from 'lucide-react';
import { PortalShell, type PortalNavItem } from './PortalShell';

const adminNavItems: PortalNavItem[] = [
  { to: '/admin', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  { to: '/admin/admins', label: 'Administrators', icon: <UserCog className="h-4 w-4" /> },
  { to: '/admin/users', label: 'User Management', icon: <Users className="h-4 w-4" /> },
  { to: '/admin/recyclers', label: 'Recycler Management', icon: <Building2 className="h-4 w-4" /> },
  { to: '/admin/verification', label: 'Partner Verification', icon: <ShieldCheck className="h-4 w-4" /> },
  { to: '/admin/categories', label: 'Category Management', icon: <FolderTree className="h-4 w-4" /> },
  { to: '/admin/requests', label: 'Request Management', icon: <ClipboardList className="h-4 w-4" /> },
  { to: '/admin/disposal-records', label: 'Disposal Records', icon: <FileCheck2 className="h-4 w-4" /> },
  { to: '/admin/analytics', label: 'Analytics & Reports', icon: <BarChart3 className="h-4 w-4" /> },
  { to: '/admin/notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" /> },
  { to: '/admin/settings', label: 'System Settings', icon: <Settings className="h-4 w-4" /> },
];

export function AdminLayout() {
  return (
    <PortalShell
      portalTitle="Administrator Portal"
      roleLabel="Administrator"
      roleTone="warning"
      navItems={adminNavItems}
    />
  );
}
