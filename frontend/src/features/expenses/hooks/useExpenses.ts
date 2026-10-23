import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as api from '../api/expenses.api';
import type { ExpenseInput, ExpenseListQuery, ExpenseStatus } from '../types';

export const expenseKeys = {
  all: ['expenses'] as const,
  list: (query?: ExpenseListQuery) => ['expenses', 'list', query] as const,
  detail: (id: string) => ['expenses', 'detail', id] as const,
  summary: ['expenses', 'summary'] as const,
  reference: ['expenses', 'reference'] as const,
  eventSpending: ['expenses', 'event-spending'] as const,
  unplanned: (status?: ExpenseStatus) => ['expenses', 'unplanned', status] as const,
  clubs: ['expenses', 'clubs'] as const,
  club: (id: string) => ['expenses', 'clubs', id] as const,
  report: ['expenses', 'report'] as const,
};

export function useExpenses(query?: ExpenseListQuery, enabled = true) {
  return useQuery({ queryKey: expenseKeys.list(query), queryFn: () => api.getExpenses(query), enabled });
}

export function useExpense(id?: string) {
  return useQuery({
    queryKey: expenseKeys.detail(id ?? ''),
    queryFn: () => api.getExpense(id!),
    enabled: Boolean(id),
  });
}

export function useExpenseSummary() {
  return useQuery({ queryKey: expenseKeys.summary, queryFn: api.getExpenseSummary });
}

export function useExpenseReferenceData() {
  return useQuery({ queryKey: expenseKeys.reference, queryFn: api.getExpenseReferenceData });
}

export function useEventSpendingSummary(enabled = true) {
  return useQuery({
    queryKey: expenseKeys.eventSpending,
    queryFn: api.getEventSpendingSummary,
    enabled,
  });
}

export function useClubExpenseSummaries() {
  return useQuery({ queryKey: expenseKeys.clubs, queryFn: api.getClubExpenseSummaries });
}

export function useClubExpenseDetail(clubId?: string) {
  return useQuery({
    queryKey: expenseKeys.club(clubId ?? ''),
    queryFn: () => api.getClubExpenseDetail(clubId!),
    enabled: Boolean(clubId),
  });
}

export function useExpenseReport() {
  return useQuery({ queryKey: expenseKeys.report, queryFn: api.getExpenseReport });
}

function useExpenseMutation<TVariables>(mutationFn: (variables: TVariables) => Promise<unknown>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => client.invalidateQueries({ queryKey: expenseKeys.all }),
  });
}

export function useCreateExpense() {
  return useExpenseMutation((body: ExpenseInput) => api.createExpense(body));
}

export function useUpdateExpense() {
  return useExpenseMutation(({ id, body }: { id: string; body: Partial<ExpenseInput> & { version: number } }) =>
    api.updateExpense(id, body),
  );
}

export function useSubmitExpense() {
  return useExpenseMutation(({ id, version }: { id: string; version: number }) =>
    api.submitExpense(id, version),
  );
}

export function useUnplannedExpenses(status?: ExpenseStatus) {
  return useQuery({ queryKey: expenseKeys.unplanned(status), queryFn: () => api.getUnplannedExpenses(status) });
}
