import { Outlet } from 'react-router';
import { ShieldAlert } from 'lucide-react';
import type { RoleName } from '@/types/planning';
import { useRole } from '../hooks/useRole';

/** Route guard: only the given roles see the nested routes, others get a "no access" page. */
export function RoleRoute({ roles }: { roles: RoleName[] }) {
  const { hasRole } = useRole();
  if (hasRole(...roles)) return <Outlet />;
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-24 text-center">
      <ShieldAlert size={28} className="text-[#C05621]" />
      <h1 className="text-[18px] font-bold text-text-primary">You do not have access to this page</h1>
      <p className="text-[13px] text-text-muted">This screen is for: {roles.map((r) => r.replace('_', ' ').toLowerCase()).join(', ')}.</p>
    </div>
  );
}
