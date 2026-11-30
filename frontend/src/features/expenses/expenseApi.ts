import { http } from '@/lib/axios';
import type { ExpenseDashboard, ExpenseInvoice, ExpenseLine, ExpenseReference } from './types';

export const expenseKeys = { all: ['expenses'] as const, dashboard: (id?: string, page = 1, fiscalYearId?: string) => ['expenses', 'dashboard', id ?? 'all', fiscalYearId ?? 'current', page] as const, invoice: (id: string) => ['expenses', 'invoice', id] as const, reference: (id: string) => ['expenses', 'reference', id] as const };

export const expenseApi = {
  dashboard: (budgetPlanId?: string, page = 1, fiscalYearId?: string) => http.get('/expense-dashboard', { params: { ...(budgetPlanId ? { budgetPlanId } : {}), ...(fiscalYearId ? { fiscalYearId } : {}), page, limit: 10 } }).then((r) => r.data.data.dashboard as ExpenseDashboard),
  reference: (planId: string) => http.get(`/expense-reference/${planId}`).then((r) => r.data.data.reference as ExpenseReference),
  invoice: (id: string) => http.get(`/expense-invoices/${id}`).then((r) => r.data.data as { invoice: ExpenseInvoice; items: ExpenseLine[]; history: Array<{ id: string; eventType: string; note: string | null; createdAt: string }> }),
  create: (body: { budgetPlanId: string; invoiceNumber: string; invoiceDate: string; vendorName: string; description?: string | null; note?: string | null; items: ExpenseLine[] }) => http.post('/expense-invoices', body).then((r) => r.data.data.invoice as ExpenseInvoice),
  update: (id: string, body: { version: number; invoiceNumber: string; invoiceDate: string; vendorName: string; description?: string | null; note?: string | null; items: ExpenseLine[] }) => http.patch(`/expense-invoices/${id}`, body).then((r) => r.data.data.invoice as ExpenseInvoice),
  submit: (id: string) => http.post(`/expense-invoices/${id}/submit`).then((r) => r.data.data.invoice as ExpenseInvoice),
  approve: (id: string) => http.post(`/expense-invoices/${id}/approve`).then((r) => r.data.data.invoice as ExpenseInvoice),
  reject: (id: string, reason: string) => http.post(`/expense-invoices/${id}/reject`, { reason }).then((r) => r.data.data.invoice as ExpenseInvoice),
};

