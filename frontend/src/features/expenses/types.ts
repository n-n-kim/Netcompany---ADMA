export type ExpenseStatus = 'DRAFT' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';

export interface ExpenseItemInput {
  budgetPlanItemId: string | null;
  description: string;
  category: string;
  actualQuantity: number;
  unit: string;
  actualUnitPrice: number;
}

export interface ExpenseItem {
  id: string;
  budgetPlanItemId: string | null;
  budgetPlanItem: {
    id: string;
    name: string;
    approvedQuantity: string;
    approvedUnitPrice: string;
    approvedAmount: string;
  } | null;
  description: string;
  category: string;
  actualQuantity: string;
  unit: string;
  actualUnitPrice: string;
  actualAmount: string;
  allocation: 'PLANNED' | 'UNPLANNED';
}

export interface ExpenseDocument {
  id: string;
  fileName: string;
  contentType: string;
  fileSize: string;
  createdAt: string;
}

export interface ExpenseHistoryEntry {
  id: string;
  eventType: string;
  actorName?: string;
  actorRole: string;
  beforeData: Record<string, unknown> | null;
  afterData: Record<string, unknown> | null;
  note: string | null;
  createdAt: string;
}

export interface ExpenseInvoice {
  id: string;
  budgetPlanId: string;
  budgetPlanTitle?: string;
  fiscalYear?: number;
  clubId: string;
  clubName?: string;
  invoiceNumber: string;
  invoiceDate: string;
  vendorName: string;
  description: string | null;
  note: string | null;
  total: string;
  status: ExpenseStatus;
  rejectionReason: string | null;
  submittedById: string;
  submittedByName?: string;
  reviewedById: string | null;
  reviewedByName?: string;
  submittedAt: string | null;
  approvedAt: string | null;
  rejectedAt: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
  itemCount: number;
  unplannedItemCount: number;
  allocation: 'PLANNED' | 'CONTAINS_UNPLANNED';
  items?: ExpenseItem[];
  documents?: ExpenseDocument[];
  history?: ExpenseHistoryEntry[];
}

export interface ApprovedBudgetPlanItem {
  id: string;
  name: string;
  category: string;
  unit: string;
  approvedQuantity: string;
  approvedUnitPrice: string;
  approvedAmount: string;
}

export interface ApprovedBudgetPlan {
  id: string;
  title: string;
  clubId: string;
  clubName?: string;
  fiscalYearId: string;
  fiscalYear?: number;
  approvedAmount: string;
  items: ApprovedBudgetPlanItem[];
}

export interface ExpenseSummary {
  approvedAmount: string;
  actualSpending: string;
  pendingAmount: string;
  unplannedSpending: string;
  pendingCount: number;
  approvedCount: number;
  clubCount: number;
}

export type EventSpendingStatus = 'NOT_SPENT' | 'AVAILABLE' | 'FULLY_SPENT' | 'OVER_BUDGET' | 'UNPLANNED';

export interface EventSpendingItem {
  id: string;
  budgetPlanItemId: string | null;
  clubId: string;
  clubName: string;
  eventName: string;
  itemName: string;
  unit: string;
  budgetAmount: string | null;
  spentAmount: string;
  remainingAmount: string | null;
  status: EventSpendingStatus;
  invoiceNumber: string | null;
}

export interface ClubExpenseSummary {
  clubId: string;
  clubName: string;
  budgetPlanId: string | null;
  budgetPlanTitle: string | null;
  fiscalYearId: string | null;
  approvedAmount: string;
  actualSpending: string;
  pendingAmount: string;
  unplannedSpending: string;
  approvedInvoices: number;
  pendingInvoices: number;
}

export interface ClubBudgetItemSpending {
  id: string;
  name: string;
  category: string;
  unit: string;
  approvedQuantity: string;
  approvedUnitPrice: string;
  approvedAmount: string;
  actualQuantity: string;
  actualUnitPrice: string;
  actualSpending: string;
  exceedsApproved: boolean;
}

export interface ClubExpenseDetail {
  summary: ClubExpenseSummary;
  fiscalYear?: number;
  budgetItems: ClubBudgetItemSpending[];
  invoices: ExpenseInvoice[];
}

export interface ExpenseReportData {
  categories: Array<{ category: string; approvedAmount: string; actualSpending: string }>;
  budgetItems: Array<{
    id: string;
    clubName: string;
    name: string;
    category: string;
    approvedAmount: string;
    actualSpending: string;
  }>;
}

export interface ExpenseListQuery {
  search?: string;
  status?: ExpenseStatus;
  scope?: 'ALL' | 'MY';
  allocation?: 'ALL' | 'PLANNED' | 'UNPLANNED';
  clubId?: string;
  fiscalYearId?: string;
  fromDate?: string;
  toDate?: string;
  waitingDays?: number;
  page?: number;
  limit?: number;
  sort?: 'OLDEST' | 'NEWEST' | 'HIGHEST_AMOUNT' | 'CLUB';
}

export interface ExpenseInput {
  budgetPlanId: string;
  invoiceNumber: string;
  invoiceDate: string;
  vendorName: string;
  description?: string | null;
  note?: string | null;
  items: ExpenseItemInput[];
}

export interface ApiResponse<T> {
  message: string;
  data: T;
  metadata?: { total: number; page: number; limit: number; totalPages: number };
}
