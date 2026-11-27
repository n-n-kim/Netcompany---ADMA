import { useAuthStore } from '@/stores/useAuthStore';
import type { RoleName } from '@/types/planning';

/** Role checks used by the sidebar, the route guards and the screens. */
export function useRole() {
  const user = useAuthStore((s) => s.user);
  const role = (user?.roleName ?? null) as RoleName | null;
  return {
    user,
    role,
    clubId: user?.clubId ?? null,
    isSystemAdmin: role === 'SYSTEM_ADMIN',
    isChairman: role === 'CHAIRMAN',
    isFc: role === 'FINANCIAL_CONTROLLER',
    /** Chairman or FC: sees every submitted plan */
    isReviewer: role === 'CHAIRMAN' || role === 'FINANCIAL_CONTROLLER',
    isClubOwner: role === 'CLUB_OWNER',
    isContributor: role === 'CONTRIBUTOR',
    /** Club owner or contributor: works on its own club's plan */
    isClubMember: role === 'CLUB_OWNER' || role === 'CONTRIBUTOR',
    hasRole: (...roles: RoleName[]) => role !== null && roles.includes(role),
  };
}
