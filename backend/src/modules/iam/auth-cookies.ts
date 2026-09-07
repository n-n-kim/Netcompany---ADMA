import { ForbiddenException } from '@nestjs/common';
import type { CookieOptions, Request, Response } from 'express';

export const ACCESS_COOKIE = 'adma_access';
export const REFRESH_COOKIE = 'adma_refresh';
export const GOOGLE_NONCE_COOKIE = 'adma_google_nonce';
export const ACCESS_SECONDS = 15 * 60;
export const SESSION_SECONDS = 7 * 24 * 60 * 60;

export function readCookie(request: Request, name: string): string | undefined {
  const part = request.headers.cookie?.split(';').map(item => item.trim()).find(item => item.startsWith(`${name}=`));
  if (!part) return undefined;
  try { return decodeURIComponent(part.slice(name.length + 1)); } catch { return undefined; }
}

export function cookieOptions(secure: boolean, path = '/api/auth'): CookieOptions {
  return { httpOnly: true, secure, sameSite: 'lax', path };
}

export function clearAuthCookies(response: Response, secure: boolean): void {
  response.clearCookie(ACCESS_COOKIE, cookieOptions(secure, '/api'));
  response.clearCookie(REFRESH_COOKIE, cookieOptions(secure));
  response.clearCookie(GOOGLE_NONCE_COOKIE, cookieOptions(secure));
}

export function assertBrowserMutation(request: Request, origins: string): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return;
  const allowedOrigins = origins.split(',').map(origin => origin.trim()).filter(Boolean);
  if (request.headers['x-adma-csrf'] !== '1' || !request.headers.origin || !allowedOrigins.includes(request.headers.origin)) {
    throw new ForbiddenException('Request origin is not allowed');
  }
}
