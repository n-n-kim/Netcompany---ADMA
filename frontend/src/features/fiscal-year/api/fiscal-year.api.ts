import { http } from '@/lib/axios';
import type { BudgetPlan, Club, FiscalYear, Pagination } from '@/types/planning';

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

export interface AllocationRow {
  submissionId: string;
  kind: 'PLAN' | 'ADJUSTMENT' | 'ADHOC';
  clubId: string;
  budgetPlanId: string | null;
  adhocRequestId: string | null;
  approvedAt: string | null;
  amount: number;
}
export interface Allocation {
  summary: { pool: number; allocated: number; remaining: number };
  rows: AllocationRow[];
  pagination: Pagination;
}

export const fiscalYearApi = {
  current: () => http.get('/fiscal-years/current').then((r) => r.data.data as CurrentFiscalYears),
  list: () =>
    http
      .get('/fiscal-years', { params: { limit: 50 } })
      .then((r) => (r.data.data.fiscalYears as FiscalYear[]).sort((a, b) => b.year - a.year)),
  plans: (ids: string[]) =>
    ids.length
      ? http
          .get('/budget-plans', { params: { ids: ids.join(','), limit: 200 } })
          .then((r) => r.data.data.budgetPlans as BudgetPlan[])
      : Promise.resolve([] as BudgetPlan[]),
  adhocs: (ids: string[]) =>
    ids.length
      ? http
          .get('/adhoc-requests', { params: { ids: ids.join(','), limit: 200 } })
          .then(
            (r) =>
              r.data.data.adhocRequests as Array<{
                id: string;
                code: string;
                clubId: string;
                title: string;
              }>,
          )
      : Promise.resolve([]),
  /** one page of the allocation records (ids only) + the summary of the whole year */
  allocation: (id: string, page: number, limit = 10) =>
    http.get(`/fiscal-years/${id}/allocation`, { params: { page, limit } }).then((r) => r.data.data.allocation as Allocation),
  clubs: () =>
    http.get('/clubs', { params: { limit: 100 } }).then((r) => r.data.data.clubList as Club[]),
  update: (id: string, body: FiscalYearUpdateBody) =>
    http.patch(`/fiscal-years/${id}`, body).then((r) => r.data.data.fiscalYear as FiscalYear),
  publish: (id: string) =>
    http.post(`/fiscal-years/${id}/publish`).then((r) => r.data.data.fiscalYear as FiscalYear),
};

export const fiscalYearKeys = {
  all: ['fiscal-years'] as const,
  current: () => [...fiscalYearKeys.all, 'current'] as const,
  list: () => [...fiscalYearKeys.all, 'list'] as const,
  allocation: (id: string, page = 1) => [...fiscalYearKeys.all, 'allocation', id, page] as const,
};
