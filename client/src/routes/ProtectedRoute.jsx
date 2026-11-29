import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { FullPageLoader } from '../components/common/LoadingSkeleton';
import { useAuth } from '../hooks/useAuth';

/** Only signed-in users may pass; others go to /login (and come back after). */
export function ProtectedRoute() {
  const { isAuthenticated, initializing, isPasswordRecovery } = useAuth();
  const location = useLocation();
  if (initializing) return <FullPageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location }} />;
  // A recovery link that landed on an app page still needs a new password first.
  if (isPasswordRecovery) return <Navigate to="/reset-password" replace />;
  return <Outlet />;
}

/** Login/register pages: signed-in users are sent to the dashboard. */
export function PublicOnlyRoute() {
  const { isAuthenticated, initializing } = useAuth();
  if (initializing) return <FullPageLoader />;
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
