export type ReportPeriod =
  | 'ANNUAL'
  | 'Q1'
  | 'Q2'
  | 'Q3'
  | 'Q4'
  | 'M01'
  | 'M02'
  | 'M03'
  | 'M04'
  | 'M05'
  | 'M06'
  | 'M07'
  | 'M08'
  | 'M09'
  | 'M10'
  | 'M11'
  | 'M12';

export interface ReportFilters {
  fiscalYearId?: string;
  clubId?: string;
  period?: ReportPeriod;
}
export interface ReportBreakdownRow {
  id: string;
  name: string;
  clubId?: string;
  clubName?: string;
  budget: number;
  actual: number;
  remaining: number;
  utilization: number;
}

export interface ReportingDashboard {
  access: {
    role: 'CHAIRMAN' | 'FINANCIAL_CONTROLLER' | 'CLUB_OWNER' | 'CONTRIBUTOR';
    view: 'PROGRAM_OVERVIEW' | 'FINANCIAL_CONTROL' | 'CLUB_MANAGEMENT' | 'OPERATIONAL_ENTRY';
    canSelectClub: boolean;
    canViewForecast: boolean;
    canGenerate: boolean;
    canExport: boolean;
    canViewArchive: boolean;
    defaultBreakdown: 'clubs' | 'events' | 'categories';
    allowedBreakdowns: Array<'clubs' | 'events' | 'categories'>;
  };
  filters: {
    fiscalYear: { id: string; year: number; status: string };
    period: { period: ReportPeriod; label: string; startDate: string; endDate: string };
    scope: { clubId: string | null; clubName: string | null };
    availableFiscalYears: Array<{ id: string; year: number; status: string }>;
    availableClubs: Array<{ id: string; name: string }>;
    source: { planCount: number; approvedInvoiceCount: number; pendingInvoiceCount: number };
  };
  summary: {
    approvedBudget: number;
    actualSpending: number;
    remaining: number;
    utilization: number;
    pendingReviewAmount: number;
    pendingReviewCount: number;
    unplannedSpending: number;
    forecastAmount: number;
    forecastVariance: number;
    forecastConfidence: 'LOW' | 'MEDIUM' | 'HIGH';
    forecastMethod: string;
    dataThrough: string;
  };
  timeline: Array<{
    key: string;
    label: string;
    planned: number;
    actual: number;
    plannedCumulative: number;
    actualCumulative: number;
    forecastCumulative: number;
    isFuture: boolean;
  }>;
  /** one page of each breakdown (paged on the server) */
  breakdowns: {
    clubs: ReportBreakdownRow[];
    events: ReportBreakdownRow[];
    categories: ReportBreakdownRow[];
  };
  breakdownPagination: Record<'clubs' | 'events' | 'categories', { page: number; limit: number; total: number; totalPages: number }>;
  attention: Array<{ type: string; severity: 'HIGH' | 'MEDIUM'; title: string; amount: number; detail: string }>;
  dataQuality: { status: 'COMPLETE' | 'PARTIAL' | 'NO_DATA'; warnings: string[] };
}

export interface ReportSnapshot {
  id: string;
  fiscalYearId: string;
  clubId: string | null;
  period: ReportPeriod;
  periodStart: string;
  periodEnd: string;
  status: 'GENERATED' | 'INCOMPLETE';
  failureReason: string | null;
  generatedAt: string;
}
