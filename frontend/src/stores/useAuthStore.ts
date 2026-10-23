import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AuthUser } from '@/features/auth/types';

interface AuthState {
  user: AuthUser | null;
  setAuth: (user: AuthUser) => void;
  logout: () => void;
}

// Persisted so a page reload keeps the user (and its clubId, which the planning screens rely on).
// The httpOnly cookie is still the source of truth: a 401 clears the store (see lib/axios.ts).
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      setAuth: (user) => set({ user }),
      logout: () => set({ user: null }),
    }),
    { name: 'adma-auth' },
  ),
);
