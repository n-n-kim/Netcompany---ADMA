import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createBudgetPlanApi,
  decideBudgetPlanApi,
  getBudgetPlanApi,
  listBudgetPlansApi,
  submitBudgetPlanApi,
  updateBudgetPlanApi,
} from '../api/budget-plan.api';
import type {
  BudgetPlanCreateInput,
  BudgetPlanDecision,
  BudgetPlanStatus,
  BudgetPlanUpdateInput,
} from '../types';

export const budgetPlanKeys = {
  all: ['budget-plans'] as const,
  list: (status?: BudgetPlanStatus) => ['budget-plans', 'list', status] as const,
  detail: (id: string) => ['budget-plans', 'detail', id] as const,
};

export function useBudgetPlans(status?: BudgetPlanStatus) {
  return useQuery({
    queryKey: budgetPlanKeys.list(status),
    queryFn: () => listBudgetPlansApi({ status, limit: 100 }),
    select: (response) => response.data.budgetPlans,
  });
}

export function useBudgetPlan(id?: string) {
  return useQuery({
    queryKey: budgetPlanKeys.detail(id ?? ''),
    queryFn: () => getBudgetPlanApi(id!),
    enabled: Boolean(id),
    select: (response) => response.data.budgetPlan,
  });
}

export function useCreateBudgetPlan() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: BudgetPlanCreateInput) => createBudgetPlanApi(body),
    onSuccess: () => client.invalidateQueries({ queryKey: budgetPlanKeys.all }),
  });
}

export function useUpdateBudgetPlan(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: BudgetPlanUpdateInput) => updateBudgetPlanApi(id, body),
    onSuccess: () => client.invalidateQueries({ queryKey: budgetPlanKeys.all }),
  });
}

export function useSubmitBudgetPlan() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => submitBudgetPlanApi(id),
    onSuccess: () => client.invalidateQueries({ queryKey: budgetPlanKeys.all }),
  });
}

export function useDecideBudgetPlan() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      decision,
      comment,
    }: {
      id: string;
      decision: BudgetPlanDecision;
      comment?: string;
    }) => decideBudgetPlanApi(id, { decision, comment }),
    onSuccess: () => client.invalidateQueries({ queryKey: budgetPlanKeys.all }),
  });
}
