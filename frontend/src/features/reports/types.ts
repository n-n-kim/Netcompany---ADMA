export type ForecastStatus = 'ON_TRACK' | 'AT_RISK' | 'OVER_BUDGET' | 'NO_BUDGET';

export interface ReportQuery {
  fiscalYear?: number;
  clubId?: string;
  asOfDate?: string;
}

export interface ReportMoneySummary {
  approvedBudget: string;
  actualSpending: string;
  pendingAmount: string;
  unplannedSpending: string;
  remainingBudget: string;
  forecastAmount: string;
  utilizationPercent: number;
  forecastStatus: ForecastStatus;
  approvedInvoices: number;
  pendingInvoices: number;
}

export interface ReportClubRow {
  clubId: string;
  clubName: string;
  approvedBudget: string;
  actualSpending: string;
  pendingAmount: string;
  unplannedSpending: string;
  remainingBudget: string;
  forecastAmount: string;
  utilizationPercent: number;
  forecastStatus: ForecastStatus;
  approvedInvoices: number;
}

export interface ReportTimelineRow {
  month: string;
  monthLabel: string;
  actualAmount: string;
  actualCumulative: string;
  forecastCumulative: string;
  plannedCumulative: string;
}

export interface FinancialReport {
  fiscalYear: {
    id: string;
    year: number;
    status: string;
    startedDate: string;
    endedDate: string;
  };
  asOfDate: string;
  scope: {
    clubId: string | null;
    availableClubs: Array<{ id: string; name: string }>;
  };
  summary: ReportMoneySummary;
  timeline: ReportTimelineRow[];
  clubs: ReportClubRow[];
  categories: Array<{
    category: string;
    approvedBudget: string;
    actualSpending: string;
  }>;
  methodology: {
    model: 'LINEAR_SPEND_PACE';
    elapsedDays: number;
    totalDays: number;
    note: string;
  };
}

export interface FinancialReportResponse {
  message: string;
  data: { report: FinancialReport };
}

