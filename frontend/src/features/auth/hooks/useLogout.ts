import { useNavigate } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/useAuthStore';
import { logoutApi } from '@/features/auth/api/auth.api';

/** Clears the httpOnly cookie on the server, then the local session and every cached query. */
export function useLogout() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const logout = useAuthStore((s) => s.logout);

  const mutation = useMutation({
    mutationFn: logoutApi,
    // Leave the app even if the request fails (e.g. offline): the local session is gone either way.
    onSettled: () => {
      logout();
      queryClient.clear();
      navigate('/auth/login', { replace: true });
    },
  });

  return { signOut: () => mutation.mutate(), isPending: mutation.isPending };
}
