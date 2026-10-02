import { ItemResponse } from 'src/common/dto/response/item-response';
import { BudgetPlanStatus } from '../../enums/budget-plan-status.enum';
import { BudgetPlanType } from '../../enums/budget-plan-type.enum';
import { BudgetPlanGroupType } from '../../enums/budget-plan-group-type.enum';
import { BudgetPlanScheduleType } from '../../enums/budget-plan-schedule-type.enum';

export class BudgetPlanLineResponseDto {
  id: string;
  name: string;
  category: string;
  unit: string;
  unitPrice: string;
  quantity: string;
  occurrences: number;
  participants: number | null;
  activeMonths: number[];
  monthlyAllocations: Array<{ month: number; amount: string }>;
  notes: string | null;
  lineTotal: string;
  sortOrder: number;
}

export class BudgetPlanGroupResponseDto {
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
  items: BudgetPlanLineResponseDto[];
}

export class BudgetPlanItemResponseDto extends ItemResponse {
  fiscalYearId: string;
  clubId: string;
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
  submittedAt: Date | null;
  reviewedById: string | null;
  reviewedAt: Date | null;
  reviewComment: string | null;
  clubName?: string;
  fiscalYear?: number;
  groups: BudgetPlanGroupResponseDto[];
  groupCount: number;
  itemCount: number;
}
