import { http } from '@/lib/axios';
import type {
  AnnualPurchaseDto,
  BudgetPlanDto,
  BudgetPlanVersionDto,
  Paged,
  Pagination,
} from './api.types';

// Backend list responses look like { message, data: { <key>: T[], pagination } }.
interface ListBody<K extends string, T> {
  data: { [P in K]: T[] } & { pagination: Pagination };
}

// ─── Budget plans ─────────────────────────────────────────────────────────────

export interface BudgetPlanQuery {
  clubId?: string;
  fiscalYearId?: string;
  status?: string;
  page?: number;
  limit?: number;
}

export async function getBudgetPlansApi(params?: BudgetPlanQuery): Promise<Paged<BudgetPlanDto>> {
  const { data } = await http.get<ListBody<'budgetPlanList', BudgetPlanDto>>('/budget-plans', {
    params,
  });
  return { items: data.data.budgetPlanList, pagination: data.data.pagination };
}

export async function getBudgetPlanApi(planId: string): Promise<BudgetPlanDto> {
  const { data } = await http.get<{ data: { budgetPlan: BudgetPlanDto } }>(`/budget-plans/${planId}`);
  return data.data.budgetPlan;
}

// ─── Budget plan versions ─────────────────────────────────────────────────────

export interface BudgetPlanVersionQuery {
  budgetPlanId?: string;
  status?: string;
  page?: number;
  limit?: number;
}

/** Newest version first (the server orders by versionNo DESC). */
export async function getBudgetPlanVersionsApi(
  params?: BudgetPlanVersionQuery,
): Promise<Paged<BudgetPlanVersionDto>> {
  const { data } = await http.get<ListBody<'budgetPlanVersions', BudgetPlanVersionDto>>(
    '/budget-plan-versions',
    { params },
  );
  return { items: data.data.budgetPlanVersions, pagination: data.data.pagination };
}

export async function getBudgetPlanVersionApi(versionId: string): Promise<BudgetPlanVersionDto> {
  const { data } = await http.get<{ data: { budgetPlanVersion: BudgetPlanVersionDto } }>(
    `/budget-plan-versions/${versionId}`,
  );
  return data.data.budgetPlanVersion;
}

/** POST /budget-plan-versions — create a revision (copies the latest submitted version). */
export async function createVersionRevisionApi(budgetPlanId: string): Promise<BudgetPlanVersionDto> {
  const { data } = await http.post<{ data: { budgetPlanVersion: BudgetPlanVersionDto } }>(
    '/budget-plan-versions',
    { budgetPlanId },
  );
  return data.data.budgetPlanVersion;
}

/** DELETE /budget-plan-versions/:id — discard a DRAFT revision. */
export async function deleteVersionRevisionApi(versionId: string): Promise<void> {
  await http.delete(`/budget-plan-versions/${versionId}`);
}

/** POST /budget-plan-versions/:id/submission. 422 carries `messages: SubmitValidationError[]`. */
export async function submitVersionApi(versionId: string): Promise<BudgetPlanVersionDto> {
  const { data } = await http.post<{ data: { budgetPlanVersion: BudgetPlanVersionDto } }>(
    `/budget-plan-versions/${versionId}/submission`,
  );
  return data.data.budgetPlanVersion;
}

// ─── Annual purchase items ────────────────────────────────────────────────────

export interface AnnualPurchaseInput {
  name: string;
  description?: string | null;
  /** A vendor of the plan (Vendors tab). */
  vendorId?: string | null;
  quantity: number;
  unitPrice: number;
  sortOrder?: number;
}

export async function getAnnualPurchasesApi(
  versionId: string,
): Promise<{ items: AnnualPurchaseDto[]; total: number }> {
  const { data } = await http.get<{ data: { items: AnnualPurchaseDto[]; total: number } }>(
    `/budget-plan-versions/${versionId}/annual-purchase-items`,
  );
  return data.data;
}

export async function createAnnualPurchaseApi(
  versionId: string,
  body: AnnualPurchaseInput,
): Promise<AnnualPurchaseDto> {
  const { data } = await http.post<{ data: { item: AnnualPurchaseDto } }>(
    `/budget-plan-versions/${versionId}/annual-purchase-items`,
    body,
  );
  return data.data.item;
}

export async function updateAnnualPurchaseApi(
  itemId: string,
  body: Partial<AnnualPurchaseInput>,
): Promise<AnnualPurchaseDto> {
  const { data } = await http.patch<{ data: { item: AnnualPurchaseDto } }>(
    `/annual-purchase-items/${itemId}`,
    body,
  );
  return data.data.item;
}

export async function deleteAnnualPurchaseApi(itemId: string): Promise<void> {
  await http.delete(`/annual-purchase-items/${itemId}`);
}
