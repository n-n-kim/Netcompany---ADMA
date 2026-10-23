import { http } from '@/lib/axios';
import type {
  FiscalYearListQuery,
  FiscalYearListResponse,
  FiscalYearDetailResponse,
  FiscalYearUpdateBody,
} from '@/features/fiscal-year/types';

const BASE = '/fiscal-years';

// ─── GET /fiscal-years ────────────────────────────────────────────────────────

export async function getFiscalYearListApi(
  params?: FiscalYearListQuery,
): Promise<FiscalYearListResponse> {
  const { data } = await http.get<FiscalYearListResponse>(BASE, { params });
  return data;
}

// ─── GET /fiscal-years/:id ────────────────────────────────────────────────────

export async function getFiscalYearDetailApi(id: string): Promise<FiscalYearDetailResponse> {
  const { data } = await http.get<FiscalYearDetailResponse>(`${BASE}/${id}`);
  return data;
}

// ─── PATCH /fiscal-years/:id ─────────────────────────────────────────────────

export async function updateFiscalYearApi(
  id: string,
  body: FiscalYearUpdateBody,
): Promise<FiscalYearDetailResponse> {
  const { data } = await http.patch<FiscalYearDetailResponse>(`${BASE}/${id}`, body);
  return data;
}

// ─── POST /fiscal-years/:id/statuses/publish ─────────────────────────────────

export async function publishFiscalYearApi(id: string): Promise<FiscalYearDetailResponse> {
  const { data } = await http.post<FiscalYearDetailResponse>(`${BASE}/${id}/statuses/publish`);
  return data;
}

// ─── PATCH /fiscal-years/:id (save as draft) ─────────────────────────────────
// The backend has no /statuses/draft route: saving a draft is a plain update.

export async function saveDraftFiscalYearApi(
  id: string,
  body: FiscalYearUpdateBody,
): Promise<FiscalYearDetailResponse> {
  const { data } = await http.patch<FiscalYearDetailResponse>(`${BASE}/${id}`, body);
  return data;
}
