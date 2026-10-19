import axios from 'axios';
import { useAuthStore } from '@/stores/useAuthStore';

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true, // automatically send httpOnly cookie (accessToken) with every request
});

http.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401) {
      // Cookie expired or invalid — clear user from store
      useAuthStore.getState().logout();
    }
    return Promise.reject(error);
  },
);
