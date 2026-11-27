import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { reportApi, reportKeys } from './reportApi';
import type { ReportFilters } from './types';

export const useReportingDashboard = (filters: ReportFilters) =>
  useQuery({ queryKey: reportKeys.dashboard(filters), queryFn: () => reportApi.dashboard(filters) });

export const useReportSnapshots = (filters: ReportFilters, enabled = true) =>
  useQuery({ queryKey: reportKeys.snapshots(filters), queryFn: () => reportApi.snapshots(filters), enabled });

export function useGenerateReport() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: reportApi.generate,
    onSuccess: () => client.invalidateQueries({ queryKey: reportKeys.all }),
  });
}
