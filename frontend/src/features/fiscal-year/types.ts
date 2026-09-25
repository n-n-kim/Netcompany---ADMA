// ─── Enums ───────────────────────────────────────────────────────────────────

export type FiscalYearStatus = 'INITIAL' | 'DRAFT' | 'PUBLISHED';

// ─── Fiscal Year entity ───────────────────────────────────────────────────────

export interface FiscalYear {
  id: string;
  title: string;
  year: number;
  status: FiscalYearStatus;
  submissionOpenDate: string;      // ISO date string
  submissionDeadlineDate: string;
  targetBudgetPool: number;
  startedDate: string;
  endedDate: string;
  createdAt: string;
  updatedAt: string;
}

// ─── Lazy-load pagination ─────────────────────────────────────────────────────

export interface LazyLoadPagination {
  hasNextPage: boolean;
  nextCursor: string | null;
  total: number;
}

// ─── API response shapes ──────────────────────────────────────────────────────

export interface FiscalYearListResponse {
  message: string;
  data: { fiscalYearList: FiscalYear[] };
  metadata: { lazyLoadPagination: LazyLoadPagination };
}

export interface FiscalYearDetailResponse {
  message: string;
  data: { fiscalYear: FiscalYear };
}

// ─── Query params ─────────────────────────────────────────────────────────────

export interface FiscalYearListQuery {
  limit?: number;
  year?: number;
  search?: string;
}

// ─── Update body ──────────────────────────────────────────────────────────────

export interface FiscalYearUpdateBody {
  title?: string;
  submissionOpenDate?: string;     // ISO date string
  submissionDeadlineDate?: string;
  targetBudgetPool?: number;
}
