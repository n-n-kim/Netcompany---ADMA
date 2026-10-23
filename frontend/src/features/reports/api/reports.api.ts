import { http } from '@/lib/axios';
import type { FinancialReportResponse, ReportQuery } from '../types';

const BASE = '/reports';

export async function getFinancialReport(params?: ReportQuery) {
  const { data } = await http.get<FinancialReportResponse>(`${BASE}/financial`, { params });
  return data.data.report;
}

export async function exportFinancialReport(params?: ReportQuery) {
  const response = await http.get<Blob>(`${BASE}/financial/export`, {
    params,
    responseType: 'blob',
  });
  const disposition = response.headers['content-disposition'] as string | undefined;
  const fileName = disposition?.match(/filename="?([^";]+)"?/i)?.[1] ?? 'adma-financial-report.csv';
  return { blob: response.data, fileName };
}

