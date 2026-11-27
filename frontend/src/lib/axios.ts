import axios from 'axios';
import { useAuthStore } from '@/stores/useAuthStore';

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
});

let refreshRequest: Promise<void> | null = null;

function refreshSession(): Promise<void> {
  if (!refreshRequest) {
    refreshRequest = axios
      .post(`${import.meta.env.VITE_API_URL}/auth/refresh`, {}, { withCredentials: true })
      .then(() => undefined)
      .finally(() => {
        refreshRequest = null;
      });
  }
  return refreshRequest;
}

http.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config as (typeof error.config & { _retry?: boolean }) | undefined;
    const url = String(request?.url ?? '');
    const refreshExcluded = ['/auth/login', '/auth/google', '/auth/forgot-password', '/auth/reset-password', '/auth/refresh', '/auth/logout']
      .some((path) => url.includes(path));
    if (error.response?.status === 401 && request && !request._retry && !refreshExcluded) {
      request._retry = true;
      try {
        await refreshSession();
        return http(request);
      } catch {
        useAuthStore.getState().logout();
      }
    } else if (error.response?.status === 401 && !refreshExcluded) {
      useAuthStore.getState().logout();
    }
    return Promise.reject(error);
  },
);
