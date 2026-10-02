export type BudgetPlanStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'CHANGES_REQUESTED'
  | 'APPROVED'
  | 'REJECTED';

export type BudgetPlanType = 'ANNUAL' | 'AD_HOC';
export type BudgetPlanGroupType = 'EVENT' | 'CLUB_USAGE';
export type BudgetPlanScheduleType = 'ONE_TIME' | 'WEEKLY' | 'MONTHLY';
export type BudgetPlanDecision = 'APPROVE' | 'REQUEST_CHANGES' | 'REJECT';

export interface MonthlyAllocation {
  month: number;
  amount: string;
}

export interface BudgetPlanItem {
  id: string;
  name: string;
  category: string;
  unit: string;
  unitPrice: string;
  quantity: string;
  occurrences: number;
  participants: number | null;
  activeMonths: number[];
  monthlyAllocations: MonthlyAllocation[];
  notes: string | null;
  lineTotal: string;
  sortOrder: number;
}

export interface BudgetPlanGroup {
  id: string;
  name: string;
  type: BudgetPlanGroupType;
  scheduleType: BudgetPlanScheduleType | null;
  startDate: string | null;
  endDate: string | null;
  participants: number | null;
  description: string | null;
  sortOrder: number;
  subtotal: string;
  items: BudgetPlanItem[];
}

export interface BudgetPlan {
  id: string;
  fiscalYearId: string;
  fiscalYear?: number;
  clubId: string;
  clubName?: string;
  title: string;
  description: string | null;
  planType: BudgetPlanType;
  startDate: string | null;
  endDate: string | null;
  currency: string;
  status: BudgetPlanStatus;
  totalPlannedAmount: string;
  version: number;
  createdById: string;
  submittedById: string | null;
  submittedAt: string | null;
  reviewedById: string | null;
  reviewedAt: string | null;
  reviewComment: string | null;
  groups: BudgetPlanGroup[];
  groupCount: number;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetPlanItemInput {
  name: string;
  category: string;
  unit: string;
  unitPrice: number;
  quantity: number;
  occurrences: number;
  participants?: number;
  activeMonths: number[];
  notes?: string;
}

export interface BudgetPlanGroupInput {
  name: string;
  type: BudgetPlanGroupType;
  scheduleType?: BudgetPlanScheduleType;
  startDate?: string;
  endDate?: string;
  participants?: number;
  description?: string;
  items: BudgetPlanItemInput[];
}

export interface BudgetPlanCreateInput {
  fiscalYearId: string;
  clubId?: string;
  title: string;
  description?: string;
  planType: BudgetPlanType;
  startDate?: string;
  endDate?: string;
  groups: BudgetPlanGroupInput[];
}

export interface BudgetPlanUpdateInput
  extends Omit<BudgetPlanCreateInput, 'fiscalYearId' | 'clubId'> {
  version: number;
}

export interface BudgetPlanResponse {
  message: string;
  data: { budgetPlan: BudgetPlan };
}

export interface BudgetPlanListResponse {
  message: string;
  data: { budgetPlans: BudgetPlan[] };
  metadata: { total: number; page: number; limit: number; totalPages: number };
}
