import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Card, Skeleton } from '../ui';
import { useAuth } from '../../context/useAuth';
import { getPortalPathForRole, type UserRole } from '../../types/auth';

export function ProtectedRoute({ allowedRoles }: { allowedRoles: UserRole[] }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-canvas p-6">
        <Card className="w-full max-w-md space-y-3">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </Card>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={getPortalPathForRole(user.role)} replace />;
  }

  return <Outlet />;
}
