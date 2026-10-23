import { useLocation, useNavigate } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/useAuthStore';
import { loginApi } from '@/features/auth/api/auth.api';
import type { LoginBody } from '@/features/auth/types';

export type { LoginBody };

/* ── Hook ────────────────────────────────────────────── */
export function useLogin() {
    const setAuth = useAuthStore((s) => s.setAuth);
    const navigate = useNavigate();
    const location = useLocation();
    const from =
        (location.state as { from?: { pathname: string } } | null)?.from?.pathname ?? '/';

    const mutation = useMutation({
        mutationFn: (body: LoginBody) => loginApi(body),
        onSuccess: ({ data }) => {
            // accessToken is automatically set by backend into httpOnly cookie
            // Only need to store user info in store
            setAuth(data.user);
            navigate(from, { replace: true });
        },
    });

    return {
        login: mutation.mutate,
        isPending: mutation.isPending,
        error: mutation.error
            ? extractErrorMessage(mutation.error)
            : null,
        isError: mutation.isError,
    };
}

/* ── Helpers ─────────────────────────────────────────── */
function extractErrorMessage(error: unknown): string {
    if (
        error &&
        typeof error === 'object' &&
        'response' in error &&
        (error as any).response?.data?.message
    ) {
        return (error as any).response.data.message;
    }
    if (error instanceof Error) return error.message;
    return 'Sign in failed. Please try again.';
}
