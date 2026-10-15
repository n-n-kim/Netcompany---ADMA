import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';
import {
  getFiscalYearListApi,
  getFiscalYearDetailApi,
  updateFiscalYearApi,
  publishFiscalYearApi,
  saveDraftFiscalYearApi,
} from '@/features/fiscal-year/api/fiscal-year.api';
import type { FiscalYearListQuery, FiscalYearUpdateBody } from '@/features/fiscal-year/types';

// ─── Query keys ───────────────────────────────────────────────────────────────

export const fiscalYearKeys = {
  all: ['fiscal-years'] as const,
  list: (params?: FiscalYearListQuery) => [...fiscalYearKeys.all, 'list', params] as const,
  detail: (id: string) => [...fiscalYearKeys.all, 'detail', id] as const,
};

// ─── useGetFiscalYearList ─────────────────────────────────────────────────────

export function useGetFiscalYearList(params?: FiscalYearListQuery) {
  return useQuery({
    queryKey: fiscalYearKeys.list(params),
    queryFn: () => getFiscalYearListApi(params),
    select: (res) => ({
      fiscalYearList: res.data.fiscalYearList,
      pagination: res.metadata?.lazyLoadPagination,
    }),
  });
}

// ─── useInfiniteFiscalYearList (lazy load) ────────────────────────────────────

export function useInfiniteFiscalYearList(params?: Omit<FiscalYearListQuery, 'year'>) {
  return useInfiniteQuery({
    queryKey: [...fiscalYearKeys.all, 'infinite', params] as const,
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam }) => getFiscalYearListApi({ ...params, year: pageParam }),
    getNextPageParam: (last) => {
      const p = last.metadata?.lazyLoadPagination;
      return p?.hasNext && p.lastItem != null ? p.lastItem : undefined;
    },
    select: (data) => ({
      fiscalYearList: data.pages.flatMap((p) => p.data.fiscalYearList),
    }),
  });
}

// ─── useGetFiscalYearDetail ───────────────────────────────────────────────────

export function useGetFiscalYearDetail(id: string) {
  return useQuery({
    queryKey: fiscalYearKeys.detail(id),
    queryFn: () => getFiscalYearDetailApi(id),
    enabled: Boolean(id),
    select: (res) => res.data.fiscalYear,
  });
}

// ─── useUpdateFiscalYear ──────────────────────────────────────────────────────

export function useUpdateFiscalYear(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: FiscalYearUpdateBody) => updateFiscalYearApi(id, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: fiscalYearKeys.all });
    },
  });
}

// ─── usePublishFiscalYear ─────────────────────────────────────────────────────

export function usePublishFiscalYear(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => publishFiscalYearApi(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: fiscalYearKeys.all });
    },
  });
}

// ─── useSaveDraftFiscalYear ───────────────────────────────────────────────────

export function useSaveDraftFiscalYear(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: FiscalYearUpdateBody) => saveDraftFiscalYearApi(id, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: fiscalYearKeys.all });
    },
  });
}
