import { http } from '@/lib/axios';
import type { FiscalYear } from '@/types/planning';

export interface CurrentFiscalYears {
  /** next year: the plans being built / reviewed */
  planning: FiscalYear | null;
  /** this year: the plans being executed */
  operating: FiscalYear | null;
}

export interface FiscalYearUpdateBody {
  targetBudgetPool?: number;
  planningOpenDate?: string;
  planningDeadlineDate?: string;
}

export const fiscalYearApi = {
  current: () => http.get('/fiscal-years/current').then((r) => r.data.data as CurrentFiscalYears),
  update: (id: string, body: FiscalYearUpdateBody) =>
    http.patch(`/fiscal-years/${id}`, body).then((r) => r.data.data.fiscalYear as FiscalYear),
  publish: (id: string) => http.post(`/fiscal-years/${id}/publish`).then((r) => r.data.data.fiscalYear as FiscalYear),
};

export const fiscalYearKeys = {
  all: ['fiscal-years'] as const,
  current: () => [...fiscalYearKeys.all, 'current'] as const,
};
