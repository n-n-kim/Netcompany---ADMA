import type { ReportQuery } from '../dto/queries/report-query.dto';

type Breakdowns<R> = { clubs: R[]; events: R[]; categories: R[] };
type Page = { page: number; limit: number; total: number; totalPages: number };

/**
 * Pages the breakdown tables of a computed report for the dashboard response.
 * The selected breakdown returns the requested page, the others their first page.
 * (Export / snapshots use the full report.)
 */
export function pageBreakdowns<R, T extends { breakdowns: Breakdowns<R> }>(report: T, query: ReportQuery) {
  const limit = query.breakdownLimit;
  const keys = ['clubs', 'events', 'categories'] as const;
  const breakdowns = {} as Breakdowns<R>;
  const breakdownPagination = {} as Record<(typeof keys)[number], Page>;
  for (const key of keys) {
    const rows = report.breakdowns[key];
    const totalPages = Math.max(1, Math.ceil(rows.length / limit));
    const page = Math.min(key === query.breakdown ? query.breakdownPage : 1, totalPages);
    breakdowns[key] = rows.slice((page - 1) * limit, page * limit);
    breakdownPagination[key] = { page, limit, total: rows.length, totalPages };
  }
  return { ...report, breakdowns, breakdownPagination };
}
