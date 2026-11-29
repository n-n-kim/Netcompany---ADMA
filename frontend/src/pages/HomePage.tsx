import { Navigate } from 'react-router';
import { useRole } from '@/features/auth';

/** No overview page: "/" opens the first page of the role's menu. */
export default function HomePage() {
  const { role } = useRole();
  const to =
    role === 'SYSTEM_ADMIN'
      ? '/admin/users'
      : role === 'CHAIRMAN' || role === 'FINANCIAL_CONTROLLER'
        ? '/approval-queue'
        : role === 'CLUB_OWNER' || role === 'CONTRIBUTOR'
          ? '/planning/budget'
          : '/vendors';
  return <Navigate to={to} replace />;
}
