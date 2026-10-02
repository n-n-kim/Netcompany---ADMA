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
        (location.state as { from?: { pathname: string } } | null)?.from?.pathname ?? '/planning';

    const mutation = useMutation({
        mutationFn: (body: LoginBody) => loginApi(body),
        onSuccess: ({ data }) => {
            // accessToken đã được backend set vào httpOnly cookie tự động
            // Chỉ cần lưu thông tin user vào store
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
    return 'Đăng nhập thất bại. Vui lòng thử lại.';
}
