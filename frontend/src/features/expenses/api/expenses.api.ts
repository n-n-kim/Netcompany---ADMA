import { http } from '@/lib/axios';
import type {
  ApiResponse,
  ApprovedBudgetPlan,
  ExpenseInput,
  ExpenseInvoice,
  ExpenseListQuery,
  ExpenseStatus,
  ExpenseSummary,
  ClubExpenseSummary,
  ClubExpenseDetail,
  ExpenseReportData,
  EventSpendingItem,
} from '../types';

const BASE = '/expense-invoices';

export async function getExpenses(params?: ExpenseListQuery) {
  const { data } = await http.get<ApiResponse<{ invoices: ExpenseInvoice[] }>>(BASE, { params });
  return data;
}

export async function getExpense(id: string) {
  const { data } = await http.get<ApiResponse<{ invoice: ExpenseInvoice }>>(`${BASE}/${id}`);
  return data.data.invoice;
}

export async function getExpenseSummary() {
  const { data } = await http.get<ApiResponse<{ summary: ExpenseSummary }>>(`${BASE}/summary`);
  return data.data.summary;
}

export async function getExpenseReferenceData() {
  const { data } = await http.get<ApiResponse<{ budgetPlans: ApprovedBudgetPlan[] }>>(
    `${BASE}/reference-data`,
  );
  return data.data.budgetPlans;
}

export async function getEventSpendingSummary() {
  const { data } = await http.get<ApiResponse<{ items: EventSpendingItem[] }>>(
    `${BASE}/event-spending-summary`,
  );
  return data.data.items;
}

export async function getClubExpenseSummaries() {
  const { data } = await http.get<ApiResponse<{ clubs: ClubExpenseSummary[] }>>(`${BASE}/club-summaries`);
  return data.data.clubs;
}

export async function getClubExpenseDetail(clubId: string) {
  const { data } = await http.get<ApiResponse<{ club: ClubExpenseDetail }>>(`${BASE}/clubs/${clubId}`);
  return data.data.club;
}

export async function getExpenseReport() {
  const { data } = await http.get<ApiResponse<{ report: ExpenseReportData }>>(`${BASE}/report`);
  return data.data.report;
}

export async function createExpense(body: ExpenseInput) {
  const { data } = await http.post<ApiResponse<{ invoice: ExpenseInvoice }>>(BASE, body);
  return data.data.invoice;
}

export async function updateExpense(id: string, body: Partial<ExpenseInput> & { version: number }) {
  const { data } = await http.patch<ApiResponse<{ invoice: ExpenseInvoice }>>(`${BASE}/${id}`, body);
  return data.data.invoice;
}

export async function uploadExpenseDocument(id: string, file: File) {
  const form = new FormData();
  form.append('file', file);
  await http.post(`${BASE}/${id}/documents`, form);
}

export async function removeExpenseDocument(id: string, documentId: string) {
  await http.delete(`${BASE}/${id}/documents/${documentId}`);
}

export function expenseDocumentUrl(id: string, documentId: string) {
  const base = String(import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');
  return `${base}${BASE}/${id}/documents/${documentId}`;
}

export async function submitExpense(id: string, version: number) {
  const { data } = await http.post<ApiResponse<{ invoice: ExpenseInvoice }>>(`${BASE}/${id}/submit`, {
    version,
  });
  return data.data.invoice;
}

export async function saveExpenseReview(
  id: string,
  body: Omit<ExpenseInput, 'budgetPlanId'> & { version: number },
) {
  const { data } = await http.patch<ApiResponse<{ invoice: ExpenseInvoice }>>(
    `${BASE}/${id}/review`,
    body,
  );
  return data.data.invoice;
}

export async function approveExpense(id: string, version: number) {
  const { data } = await http.post<ApiResponse<{ invoice: ExpenseInvoice }>>(`${BASE}/${id}/approve`, {
    version,
  });
  return data.data.invoice;
}

export async function rejectExpense(id: string, version: number, reason: string) {
  const { data } = await http.post<ApiResponse<{ invoice: ExpenseInvoice }>>(`${BASE}/${id}/reject`, {
    version,
    reason,
  });
  return data.data.invoice;
}

export async function getUnplannedExpenses(status?: ExpenseStatus) {
  const { data } = await http.get<ApiResponse<{ items: Array<Record<string, string>> }>>(
    `${BASE}/unplanned`,
    { params: { status } },
  );
  return data.data.items;
}
