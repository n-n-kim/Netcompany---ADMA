import { http } from '@/lib/axios';
import type { LoginBody, LoginResponse } from '@/features/auth/types';

/**
 * POST /auth/login
 * Backend sets `accessToken` cookie (httpOnly) via CookiesSetterInterceptor.
 * Response body only contains { message, data: { user } }.
 */
export async function loginApi(body: LoginBody): Promise<LoginResponse> {
  const { data } = await http.post<LoginResponse>('/auth/login', body, {
    withCredentials: true, // send/receive cookie
  });
  return data;
}

/**
 * POST /auth/logout
 * Backend clears `accessToken` cookie.
 */
export async function logoutApi(): Promise<void> {
  await http.post('/auth/logout', {}, { withCredentials: true });
}

/**
 * GET /auth/profile
 * Returns current user information (uses accessToken cookie for authentication).
 */
export async function getProfileApi(): Promise<LoginResponse['data']['user']> {
  const { data } = await http.get<{ message: string; data: { user: LoginResponse['data']['user'] } }>(
    '/auth/profile',
    { withCredentials: true },
  );
  return data.data.user;
}

export async function googleLoginApi(credential: string): Promise<LoginResponse> {
  const { data } = await http.post<LoginResponse>('/auth/google', { credential });
  return data;
}

export async function forgotPasswordApi(email: string): Promise<{ resetToken?: string }> {
  const { data } = await http.post<{ data: { resetToken?: string } }>('/auth/forgot-password', { email });
  return data.data;
}

export async function resetPasswordApi(token: string, password: string): Promise<void> {
  await http.post('/auth/reset-password', { token, password });
}

export async function changePasswordApi(currentPassword: string, newPassword: string): Promise<void> {
  await http.post('/auth/change-password', { currentPassword, newPassword });
}
