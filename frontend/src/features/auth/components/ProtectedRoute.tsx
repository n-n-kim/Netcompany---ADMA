import { Navigate, Outlet, useLocation } from 'react-router';
import { useSession } from '../hooks/useSession';

export function ProtectedRoute() {
  const { user, isChecking } = useSession();
  const location = useLocation();

  // No session (never signed in, signed out, or the server answered 401): go to the login page.
  if (!user) return <Navigate to="/auth/login" replace state={{ from: location }} />;

  if (isChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-canvas">
        <span className="size-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return <Outlet />;
}
