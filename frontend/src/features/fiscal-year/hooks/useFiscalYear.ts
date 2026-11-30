import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fiscalYearApi, fiscalYearKeys, type FiscalYearUpdateBody } from '../api/fiscal-year.api';

/** The planning year (next year) and the operation year (this year). No other year is shown. */
export function useCurrentFiscalYears() {
  return useQuery({ queryKey: fiscalYearKeys.current(), queryFn: fiscalYearApi.current, staleTime: 60_000 });
}

/** Every fiscal year, newest first (year filter). */
export function useFiscalYears() {
  return useQuery({ queryKey: fiscalYearKeys.list(), queryFn: fiscalYearApi.list, staleTime: 60_000 });
}

export function useUpdateFiscalYear() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: FiscalYearUpdateBody }) => fiscalYearApi.update(id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: fiscalYearKeys.all }),
  });
}

export function usePublishFiscalYear() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => fiscalYearApi.publish(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: fiscalYearKeys.all }),
  });
}
