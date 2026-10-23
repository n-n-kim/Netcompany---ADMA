import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/useAuthStore';
import { getProfileApi } from '@/features/auth/api/auth.api';

export const sessionKeys = { profile: ['auth', 'profile'] as const };

/**
 * The access token lives in an httpOnly cookie that JavaScript cannot read, so the only way to know
 * the session is still valid is to ask the server. A 401 is handled in lib/axios.ts (it clears the store).
 */
export function useSession() {
  const user = useAuthStore((s) => s.user);
  const setAuth = useAuthStore((s) => s.setAuth);

  const query = useQuery({
    queryKey: sessionKeys.profile,
    queryFn: getProfileApi,
    enabled: Boolean(user),
    retry: false,
    staleTime: 5 * 60_000,
  });

  // Keep the stored user in sync with the server (name, role, club may have changed).
  useEffect(() => {
    if (query.data) setAuth(query.data);
  }, [query.data, setAuth]);

  return { user, isChecking: Boolean(user) && query.isLoading };
}
