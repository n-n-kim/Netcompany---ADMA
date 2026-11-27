import { http } from '@/lib/axios';
import type { ReportFilters, ReportingDashboard, ReportSnapshot } from './types';

export const reportKeys = {
  all: ['reports'] as const,
  dashboard: (filters: ReportFilters) => ['reports', 'dashboard', filters] as const,
  snapshots: (filters: ReportFilters) => ['reports', 'snapshots', filters] as const,
};
export const reportApi = {
  dashboard: (filters: ReportFilters) =>
    http.get('/reports', { params: filters }).then((response) => response.data.data.report as ReportingDashboard),

  snapshots: (filters: ReportFilters) =>
    http.get('/report-snapshots', { params: { ...filters, limit: 8 } }).then((response) => response.data.data.reports as ReportSnapshot[]),

  generate: (filters: Required<Pick<ReportFilters, 'fiscalYearId'>> & ReportFilters) =>
    http.post('/report-snapshots', filters).then((response) => response.data.data.report as ReportSnapshot),

  exportCsv: async (filters: ReportFilters) => {
    const response = await http.get('/reports/export', { params: filters, responseType: 'blob' });
    const disposition = String(response.headers['content-disposition'] ?? '');
    const filename = disposition.match(/filename="?([^";]+)"?/i)?.[1] ?? 'ADMA-report.csv';
    const url = URL.createObjectURL(response.data as Blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  },
};
