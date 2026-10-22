import { BudgetPlanStatus } from '../../enums/budget-plan-status.enum';

export class BudgetPlanItemResponseDto {
  id: string;
  clubId: string;
  clubName?: string;
  fiscalYearId: string;
  fiscalYear?: number;
  ownerId: string | null;
  status: BudgetPlanStatus;
  latestSubmittedVersionId: string | null;
  approvedVersionId: string | null;
  draftVersionId?: string | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export class BudgetPlanDetailResponseDto extends BudgetPlanItemResponseDto {
  fiscalYearInfo?: {
    year: number;
    submissionOpenDate: Date | null;
    submissionDeadlineDate: Date | null;
    status: string;
    targetBudgetPool: number;
    daysRemaining: number | null;
    isSubmissionOpen: boolean;
  };
}

