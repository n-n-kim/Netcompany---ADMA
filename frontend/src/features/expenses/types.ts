import type { Pagination } from '@/types/planning';
export type ExpenseStatus = 'DRAFT' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';

export interface ExpenseInvoice {
  id: string; budgetPlanId: string; clubId: string; submittedById: string; reviewedById: string | null;
  invoiceNumber: string; invoiceDate: string; vendorName: string; description: string | null; note: string | null;
  total: number; status: ExpenseStatus; version: number; submittedAt: string | null; reviewedAt: string | null;
  rejectionReason: string | null; createdAt: string; updatedAt: string;
}

export interface ExpenseLine {
  id?: string; expenseInvoiceId?: string; itemId: string | null; annualPurchaseItemId: string | null;
  description: string; categoryName: string | null; actualQuantity: number; unit: string | null;
  actualUnitPrice: number; actualAmount?: number;
}

export interface ExpenseDashboard {
  /** fiscal year of the plans in scope (the operating one by default) */
  fiscalYearId: string | null;
  summary: { approvedBudget: number; actualSpending: number; remaining: number; pendingCount: number; unplannedSpending: number };
  events: Array<{ budgetPlanId: string; clubId: string; clubName: string; eventId: string; title: string; budget: number; spent: number; remaining: number; itemsSpent: number; itemCount: number }>;
  /** the event table is paged on the server */
  eventsPagination: Pagination;
  categories: Array<{ name: string; budget: number; spent: number; remaining: number }>;
  recentInvoices: ExpenseInvoice[];
  plans: Array<{ id: string; code: string; clubId: string; clubName: string }>;
}

export interface ExpenseReference {
  plan: { id: string; code: string; clubId: string };
  events: Array<{ id: string; title: string; budget: number }>;
  categories: Array<{ id: string; eventId: string; name: string }>;
  items: Array<{ id: string; eventId: string; categoryId: string; name: string; unit: string | null; unitPrice: number; budget: number }>;
  annualPurchases: Array<{ id: string; name: string; unit: string | null; unitPrice: number; budget: number }>;
}

