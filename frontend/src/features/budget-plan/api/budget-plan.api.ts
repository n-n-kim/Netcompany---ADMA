import { http } from '@/lib/axios';
import type {
  BudgetPlanCreateInput,
  BudgetPlanDecision,
  BudgetPlanListResponse,
  BudgetPlanResponse,
  BudgetPlanStatus,
  BudgetPlanUpdateInput,
} from '../types';

const BASE = '/budget-plans';

export async function listBudgetPlansApi(params?: {
  status?: BudgetPlanStatus;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<BudgetPlanListResponse> {
  const { data } = await http.get<BudgetPlanListResponse>(BASE, { params });
  return data;
}

export async function getBudgetPlanApi(id: string): Promise<BudgetPlanResponse> {
  const { data } = await http.get<BudgetPlanResponse>(`${BASE}/${id}`);
  return data;
}

export async function createBudgetPlanApi(
  body: BudgetPlanCreateInput,
): Promise<BudgetPlanResponse> {
  const { data } = await http.post<BudgetPlanResponse>(BASE, body);
  return data;
}

export async function updateBudgetPlanApi(
  id: string,
  body: BudgetPlanUpdateInput,
): Promise<BudgetPlanResponse> {
  const { data } = await http.patch<BudgetPlanResponse>(`${BASE}/${id}`, body);
  return data;
}

export async function submitBudgetPlanApi(id: string): Promise<BudgetPlanResponse> {
  const { data } = await http.post<BudgetPlanResponse>(`${BASE}/${id}/submit`);
  return data;
}

export async function decideBudgetPlanApi(
  id: string,
  body: { decision: BudgetPlanDecision; comment?: string },
): Promise<BudgetPlanResponse> {
  const { data } = await http.post<BudgetPlanResponse>(`${BASE}/${id}/decision`, body);
  return data;
}
