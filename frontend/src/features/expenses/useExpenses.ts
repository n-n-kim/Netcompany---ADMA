import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { expenseApi, expenseKeys } from './expenseApi';

/** page = page of the event table (paged on the server) */
export const useExpenseDashboard = (planId?: string, page = 1, fiscalYearId?: string) =>
  useQuery({ queryKey: expenseKeys.dashboard(planId, page, fiscalYearId), queryFn: () => expenseApi.dashboard(planId, page, fiscalYearId), placeholderData: keepPreviousData });
export const useExpenseReference = (planId?: string) => useQuery({ queryKey: expenseKeys.reference(planId ?? ''), queryFn: () => expenseApi.reference(planId!), enabled: Boolean(planId) });
export const useExpenseInvoice = (id?: string) => useQuery({ queryKey: expenseKeys.invoice(id ?? ''), queryFn: () => expenseApi.invoice(id!), enabled: Boolean(id) });
export function useExpenseMutation<T>(fn: (value: T) => Promise<unknown>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => client.invalidateQueries({ queryKey: expenseKeys.all }) });
}

