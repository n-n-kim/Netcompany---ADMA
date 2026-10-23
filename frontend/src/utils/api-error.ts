import { isAxiosError } from 'axios';

interface ErrorBody {
  message?: string | string[];
  messages?: Array<string | { message?: string }>;
}

/**
 * Human readable messages from a failed API call.
 * Handles `messages` (validation lists, incl. the 422 list returned when submitting a plan),
 * then `message`, then the generic error text.
 */
export function getApiErrorMessages(error: unknown, fallback = 'Something went wrong.'): string[] {
  if (isAxiosError<ErrorBody>(error)) {
    const body = error.response?.data;
    const list = body?.messages
      ?.map((m) => (typeof m === 'string' ? m : m?.message))
      .filter((m): m is string => Boolean(m));
    if (list?.length) return list;
    if (Array.isArray(body?.message)) return body.message;
    if (body?.message) return [body.message];
  }
  if (error instanceof Error && error.message) return [error.message];
  return [fallback];
}

export function getApiErrorMessage(error: unknown, fallback?: string): string {
  return getApiErrorMessages(error, fallback).join(' • ');
}
