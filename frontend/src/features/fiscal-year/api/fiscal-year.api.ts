import { http } from '@/lib/axios';
import type { BudgetPlan, Club, FiscalYear, ReviewSubmission } from '@/types/planning';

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
  list: () =>
    http
      .get('/fiscal-years', { params: { limit: 50 } })
      .then((r) => (r.data.data.fiscalYears as FiscalYear[]).sort((a, b) => b.year - a.year)),
  /** approved rounds of the year: annual plans (PLAN) or ad-hoc requests (ADHOC) */
  approvedRounds: (fiscalYearId: string, source: 'PLAN' | 'ADHOC') =>
    http
      .get('/review-submissions', {
        params: { fiscalYearId, source, status: 'APPROVED', limit: 200 },
      })
      .then((r) => r.data.data.reviewSubmissions as ReviewSubmission[]),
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
  allocation: (id: string) => [...fiscalYearKeys.all, 'allocation', id] as const,
};
