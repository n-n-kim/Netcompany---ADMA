const configuredBaseUrl = import.meta.env.VITE_API_URL?.trim();
const API_BASE_URL = (configuredBaseUrl || "/api").replace(/\/$/, "");

interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  json?: unknown;
}

export class ApiError extends Error {
  readonly status: number;
  readonly details: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

function requestUrl(path: string) {
  return `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

function errorMessage(payload: unknown, fallback: string) {
  if (!payload || typeof payload !== "object") return fallback;

  const message = (payload as { message?: unknown }).message;
  if (Array.isArray(message)) return message.map(String).join(", ");
  if (typeof message === "string" && message.trim()) return message;

  const error = (payload as { error?: unknown }).error;
  return typeof error === "string" && error.trim() ? error : fallback;
}

async function rawRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  headers.set("X-ADMA-CSRF", "1");

  if (options.json !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(requestUrl(path), {
    ...options,
    credentials: 'include',
    cache: 'no-store',
    headers,
    body: options.json === undefined ? undefined : JSON.stringify(options.json),
  });

  if (response.status === 204) return undefined as T;

  const rawBody = await response.text();
  let payload: unknown;

  if (rawBody) {
    try {
      payload = JSON.parse(rawBody);
    } catch {
      payload = rawBody;
    }
  }

  if (!response.ok) {
    throw new ApiError(
      errorMessage(payload, `Request failed with status ${response.status}`),
      response.status,
      payload,
    );
  }

  return payload as T;
}

// Serialize cookie-changing requests across tabs as well as within this tab.
let sessionQueue: Promise<unknown> = Promise.resolve();
export function withSessionLock<T>(operation: () => Promise<T>): Promise<T> {
  const run = async (): Promise<T> => navigator.locks
    ? await navigator.locks.request('adma-session', operation)
    : await operation();
  const result = sessionQueue.then(run, run);
  sessionQueue = result.catch(() => undefined);
  return result;
}

let refreshing: Promise<void> | null = null;
function renewSession(): Promise<void> {
  if (!refreshing) {
    refreshing = withSessionLock(async () => {
      // Another tab/request may already have renewed the shared cookies.
      try { await rawRequest('/auth/me'); return; }
      catch (error) { if (!(error instanceof ApiError) || error.status !== 401) throw error; }
      await rawRequest('/auth/refresh', { method: 'POST' });
    }).finally(() => { refreshing = null; });
  }
  return refreshing;
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  try { return await rawRequest<T>(path, options); }
  catch (error) {
    const canRefresh = !path.startsWith('/auth/') || path === '/auth/me';
    if (!(error instanceof ApiError) || error.status !== 401 || !canRefresh) throw error;
    try {
      await renewSession();
      return await rawRequest<T>(path, options);
    } catch (refreshError) {
      if (refreshError instanceof ApiError && refreshError.status === 401) {
        window.dispatchEvent(new Event('adma:session-expired'));
      }
      throw refreshError;
    }
  }
}

export function getApiErrorMessage(error: unknown, fallback = "Unable to reach the server.") {
  if (error instanceof ApiError || error instanceof Error) return error.message;
  return fallback;
}

export function getApiValidationMessages(error: unknown): string[] {
  if (!(error instanceof ApiError) || !error.details || typeof error.details !== "object") return [];

  const message = (error.details as { message?: unknown }).message;
  if (Array.isArray(message)) return message.filter((item): item is string => typeof item === "string");
  return typeof message === "string" ? [message] : [];
}
