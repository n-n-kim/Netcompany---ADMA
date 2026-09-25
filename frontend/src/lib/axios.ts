import axios from 'axios';
import { useAuthStore } from '@/stores/useAuthStore';

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true, // tự động gửi httpOnly cookie (accessToken) trong mọi request
});

http.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401) {
      // Cookie hết hạn hoặc không hợp lệ — clear user khỏi store
      useAuthStore.getState().logout();
    }
    return Promise.reject(error);
  },
);
