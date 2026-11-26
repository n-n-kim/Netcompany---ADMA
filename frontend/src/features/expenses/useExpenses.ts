import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { expenseApi, expenseKeys } from './expenseApi';

export const useExpenseDashboard = (planId?: string) => useQuery({ queryKey: expenseKeys.dashboard(planId), queryFn: () => expenseApi.dashboard(planId) });
export const useExpenseReference = (planId?: string) => useQuery({ queryKey: expenseKeys.reference(planId ?? ''), queryFn: () => expenseApi.reference(planId!), enabled: Boolean(planId) });
export const useExpenseInvoice = (id?: string) => useQuery({ queryKey: expenseKeys.invoice(id ?? ''), queryFn: () => expenseApi.invoice(id!), enabled: Boolean(id) });
export function useExpenseMutation<T>(fn: (value: T) => Promise<unknown>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => client.invalidateQueries({ queryKey: expenseKeys.all }) });
}

