import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { http } from '@/lib/axios';
import type { Pagination, PlanEvent } from '@/types/planning';
import { planningKeys } from '@/features/budget-planning/api/planningApi';
import { reviewKeys } from '@/features/budget-review/api/reviewApi';

/** Mirrors backend AdhocRequestStatus: like a plan's, but final once approved. */
export type AdhocStatus = 'DRAFT' | 'SUBMITTED' | 'CHANGES_REQUESTED' | 'APPROVED' | 'REJECTED';

/** One ad-hoc request = one event (created together, named after it). */
export interface AdhocRequest {
  id: string;
  code: string;
  clubId: string;
  /** the year being operated when it was created */
  fiscalYearId: string;
  title: string;
  status: AdhocStatus;
  latestSubmissionId: string | null;
  approvedSubmissionId: string | null;
  approvedTotal: number | null;
  createdById: string | null;
  createdAt: string;
  updatedAt: string;
}

type Page<T> = { rows: T[]; pagination: Pagination };

// Under planningKeys: every event / item edit (planning mutations) refreshes them too.
export const adhocKeys = {
  all: [...planningKeys.all, 'adhoc'] as const,
  list: (filters: object) => [...adhocKeys.all, 'list', filters] as const,
  one: (id: string) => [...adhocKeys.all, 'one', id] as const,
  events: (requestIds: string, page: number) =>
    [...adhocKeys.all, 'events', requestIds, page] as const,
};

export const adhocApi = {
  list: (filters: { page?: number; limit?: number; status?: AdhocStatus; clubId?: string }) =>
    http
      .get('/adhoc-requests', { params: filters })
      .then((r) => ({
        rows: r.data.data.adhocRequests as AdhocRequest[],
        pagination: r.data.data.pagination as Pagination,
      })),
  one: (id: string) =>
    http.get(`/adhoc-requests/${id}`).then((r) => r.data.data.adhocRequest as AdhocRequest),
  remove: (id: string) => http.delete(`/adhoc-requests/${id}`),
  /** events of one or more requests (comma list) */
  events: (requestIds: string, page = 1, limit = 50) =>
    http
      .get('/events', { params: { adhocRequestId: requestIds, page, limit } })
      .then((r): Page<PlanEvent> => ({
        rows: r.data.data.events as PlanEvent[],
        pagination: r.data.data.pagination as Pagination,
      })),
  submit: (id: string, clubNote?: string) =>
    http.post('/review-submissions', { adhocRequestId: id, clubNote: clubNote || undefined }),
};

export const useAdhocRequests = (
  filters: { page?: number; limit?: number; status?: AdhocStatus },
  enabled = true,
) =>
  useQuery({
    queryKey: adhocKeys.list(filters),
    queryFn: () => adhocApi.list(filters),
    placeholderData: keepPreviousData,
    enabled,
  });

export const useAdhocRequest = (id?: string) =>
  useQuery({
    queryKey: adhocKeys.one(id ?? ''),
    queryFn: () => adhocApi.one(id!),
    enabled: Boolean(id),
  });

export const useAdhocEvents = (requestIds: string[], page = 1) => {
  const key = [...requestIds].sort().join(',');
  return useQuery({
    queryKey: adhocKeys.events(key, page),
    queryFn: () => adhocApi.events(key, page),
    enabled: requestIds.length > 0,
    placeholderData: keepPreviousData,
  });
};

/** Every write here can change the request, its events, its rounds: refresh planning and review data. */
export function useAdhocMutation<TArgs, TResult>(fn: (args: TArgs) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: planningKeys.all });
      qc.invalidateQueries({ queryKey: reviewKeys.all });
    },
  });
}
