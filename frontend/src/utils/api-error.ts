import axios from 'axios';

/** Readable message of an API error (backend: { message, messages? }). */
export function apiErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string; messages?: unknown[] } | undefined;
    if (data?.messages?.length) {
      const first = data.messages[0];
      const text = typeof first === 'string' ? first : (first as { message?: string })?.message;
      return data.messages.length > 1 ? `${text} (+${data.messages.length - 1} more)` : (text ?? data.message ?? fallback);
    }
    return data?.message ?? error.message ?? fallback;
  }
  return error instanceof Error ? error.message : fallback;
}

/** All messages of a 422 (validation lists). */
export function apiErrorList(error: unknown): string[] {
  if (!axios.isAxiosError(error)) return [];
  const data = error.response?.data as { messages?: unknown[] } | undefined;
  return (data?.messages ?? []).map((m) => (typeof m === 'string' ? m : ((m as { message?: string })?.message ?? JSON.stringify(m))));
}

// ─── kept for existing callers ───────────────────────────────────────────────
export function getApiErrorMessages(error: unknown, fallback = 'Something went wrong.'): string[] {
  const list = apiErrorList(error);
  return list.length ? list : [apiErrorMessage(error, fallback)];
}

export function getApiErrorMessage(error: unknown, fallback?: string): string {
  return getApiErrorMessages(error, fallback).join(' • ');
}
