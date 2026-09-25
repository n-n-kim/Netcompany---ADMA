import { http } from '@/lib/axios';
import type { LoginBody, LoginResponse } from '@/features/auth/types';

/**
 * POST /auth/login
 * Backend sẽ set cookie `accessToken` (httpOnly) qua CookiesSetterInterceptor.
 * Response body chỉ chứa { message, data: { user } }.
 */
export async function loginApi(body: LoginBody): Promise<LoginResponse> {
  const { data } = await http.post<LoginResponse>('/auth/login', body, {
    withCredentials: true, // gửi/nhận cookie
  });
  return data;
}

/**
 * POST /auth/logout
 * Backend sẽ clear cookie `accessToken`.
 */
export async function logoutApi(): Promise<void> {
  await http.post('/auth/logout', {}, { withCredentials: true });
}

/**
 * GET /auth/profile
 * Trả về thông tin user hiện tại (dùng cookie accessToken để xác thực).
 */
export async function getProfileApi(): Promise<LoginResponse['data']['user']> {
  const { data } = await http.get<{ message: string; data: { user: LoginResponse['data']['user'] } }>(
    '/auth/profile',
    { withCredentials: true },
  );
  return data.data.user;
}
