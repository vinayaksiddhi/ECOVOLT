import { Navigate, Outlet } from 'react-router-dom';
import { Card, Skeleton } from '../ui';
import { useAuth } from '../../context/useAuth';
import { getPortalPathForRole } from '../../types/auth';

export function PublicOnlyRoute() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <Card className="space-y-3">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-4 w-full" />
        </Card>
      </div>
    );
  }

  if (user) {
    return <Navigate to={getPortalPathForRole(user.role)} replace />;
  }

  return <Outlet />;
}
