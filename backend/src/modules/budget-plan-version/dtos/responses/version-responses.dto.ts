import { BudgetPlanVersionStatus } from '../../enums/budget-plan-version-status.enum';
import { SubmissionReason } from '../../enums/submission-reason.enum';

export class VersionItemResponseDto {
  id: string;
  budgetPlanId: string;
  versionNo: number | null;
  status: BudgetPlanVersionStatus;
  parentVersionId: string | null;
  submissionReason: SubmissionReason | null;
  changeSummary: string | null;
  submittedBy: string | null;
  submitterName?: string;
  submittedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export class VersionDetailResponseDto extends VersionItemResponseDto {
  events: {
    id: string;
    identityId: string;
    title: string;
    location: string;
    expectedParticipants: number;
    scheduleSummary: string;
    sessionCount: number;
    totalAmount: number;
  }[];
  annualPurchases: {
    id: string;
    lineageId: string;
    name: string;
    quantity: number;
    unitPrice: number;
    totalAmount: number;
  }[];
  grandTotal: number;
}

export class VersionSummaryResponseDto {
  versionId: string;
  versionNo: number | null;
  status: BudgetPlanVersionStatus;
  eventsTotal: number;
  annualPurchasesTotal: number;
  grandTotal: number;
  targetBudgetPool?: number;
  percentOfTargetPool?: number;
  breakdownSummary: {
    breakdownId: string;
    name: string;
    type: string;
    totalAmount: number;
    percentOfTotal: number;
  }[];
}

export class VersionDiffResponseDto {
  currentVersionId: string;
  baseVersionId: string;
  events: {
    added: any[];
    removed: any[];
    changed: {
      identityId: string;
      title: string;
      changes: Record<string, { old: any; new: any }>;
    }[];
  };
  annualPurchases: {
    added: any[];
    removed: any[];
    changed: {
      lineageId: string;
      name: string;
      changes: Record<string, { old: any; new: any }>;
    }[];
  };
  totalDifference: number;
}

export class VersionValidationResponseDto {
  valid: boolean;
  errors: string[];
}

