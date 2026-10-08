// ─── Enums ───────────────────────────────────────────────────────────────────

export type FiscalYearStatus = 'INITIAL' | 'DRAFT' | 'PUBLISHED';

// ─── Fiscal Year entity ───────────────────────────────────────────────────────

export interface FiscalYear {
  id: string;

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

// Cursor = year của item cuối; request kế tiếp gửi `year=lastItem` để lấy các năm < lastItem
export interface LazyLoadPagination {
  hasNext: boolean;
  lastItem: number | null;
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

  submissionOpenDate?: string;     // ISO date string
  submissionDeadlineDate?: string;
  targetBudgetPool?: number;
}
