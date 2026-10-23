import { useQuery } from '@tanstack/react-query';
import { getFinancialReport } from '../api/reports.api';
import type { ReportQuery } from '../types';

export const reportKeys = {
  all: ['reports'] as const,
  financial: (query?: ReportQuery) => [...reportKeys.all, 'financial', query] as const,
};

export function useFinancialReport(query?: ReportQuery) {
  return useQuery({
    queryKey: reportKeys.financial(query),
    queryFn: () => getFinancialReport(query),
  });
}

