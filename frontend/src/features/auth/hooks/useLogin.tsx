import { useLocation, useNavigate } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/useAuthStore';

/* ── Types ───────────────────────────────────────────── */
export interface LoginCredentials {
    email: string;
    password: string;
}

export interface LoginResponse {
    user: {
        id: string;
        name: string;
        role: 'admin' | 'user';
    };
    token: string;
}

/* ── Fake API call — TODO: replace with real endpoint ── */
async function loginApi(credentials: LoginCredentials): Promise<LoginResponse> {
    // Simulate network delay
    await new Promise((r) => setTimeout(r, 600));

    // TODO: thay bằng axios call thật:
    // const { data } = await axios.post<LoginResponse>('/api/auth/login', credentials);
    // return data;

    // Fake response
    if (credentials.email && credentials.password) {
        return {
            user: { id: '1', name: 'Linh Nguyen', role: 'admin' },
            token: 'fake-token-' + Date.now(),
        };
    }

    throw new Error('Invalid credentials');
}

/* ── Hook ────────────────────────────────────────────── */
export function useLogin() {
    const setAuth = useAuthStore((s) => s.setAuth);
    const navigate = useNavigate();
    const location = useLocation();
    const from =
        (location.state as { from?: { pathname: string } } | null)?.from?.pathname ?? '/';

    const mutation = useMutation({
        mutationFn: loginApi,
        onSuccess: ({ user, token }) => {
            setAuth(user, token);
            navigate(from, { replace: true });
        },
    });

    return {
        login: mutation.mutate,
        isPending: mutation.isPending,
        error: mutation.error?.message ?? null,
        isError: mutation.isError,
    };
}
