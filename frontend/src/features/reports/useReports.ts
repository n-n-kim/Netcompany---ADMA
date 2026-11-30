import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { reportApi, reportKeys, type BreakdownPage } from './reportApi';
import type { ReportFilters } from './types';

export const useReportingDashboard = (filters: ReportFilters, table?: BreakdownPage) =>
  useQuery({ queryKey: reportKeys.dashboard(filters, table), queryFn: () => reportApi.dashboard(filters, table), placeholderData: keepPreviousData });

export const useReportSnapshots = (filters: ReportFilters, enabled = true) =>
  useQuery({ queryKey: reportKeys.snapshots(filters), queryFn: () => reportApi.snapshots(filters), enabled });

export function useGenerateReport() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: reportApi.generate,
    onSuccess: () => client.invalidateQueries({ queryKey: reportKeys.all }),
  });
}
