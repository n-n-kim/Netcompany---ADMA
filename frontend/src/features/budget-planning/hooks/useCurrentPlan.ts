import { useRole } from '@/features/auth';
import { useCurrentFiscalYears } from '@/features/fiscal-year';
import { todayVn } from '@/utils/format';
import { usePlans } from '../api/usePlanning';

/**
 * The club's plan for the planning year (next year) and what the user may do with it.
 * Same rules as the backend (PlanAccessService / ReviewSubmissionService).
 */
export function useCurrentPlan() {
  const { isClubOwner, isClubMember } = useRole();
  const years = useCurrentFiscalYears();
  const fiscalYear = years.data?.planning ?? null;
  const plans = usePlans(fiscalYear?.id, isClubMember);
  const plan = plans.data?.rows[0] ?? null;

  const fy = fiscalYear?.status;
  const status = plan?.status;
  const draftLike = status === 'DRAFT' || status === 'CHANGES_REQUESTED';
  const approvedLike = status === 'APPROVED' || status === 'OPERATING';
  const today = todayVn();

  const canEdit =
    isClubOwner &&
    !!plan &&
    ((draftLike && (fy === 'DRAFT' || fy === 'PLANNING')) || (approvedLike && !plan.hasPendingAdjustment && (fy === 'PLANNING' || fy === 'OPERATING')));

  /** Why the plan cannot be submitted now (null = it can). */
  let submitBlocker: string | null = null;
  if (!isClubOwner) submitBlocker = 'Only the club owner can submit';
  else if (!plan || !fiscalYear) submitBlocker = 'No plan';
  else if (status === 'SUBMITTED' || plan.hasPendingAdjustment) submitBlocker = 'Waiting for the Chairman';
  else if (status === 'REJECTED' || status === 'CLOSED') submitBlocker = 'The plan is closed';
  else if (draftLike && fy !== 'PLANNING') submitBlocker = 'The Chairman has not opened the year for submission yet';
  else if (status === 'DRAFT' && today < fiscalYear.planningOpenDate) submitBlocker = 'The submission window is not open yet';
  else if (status === 'DRAFT' && today > fiscalYear.planningDeadlineDate) submitBlocker = 'The submission deadline has passed';

  const submitKind = status === 'CHANGES_REQUESTED' ? 'RESUBMIT' : approvedLike ? 'ADDITION' : 'ORIGIN';

  return {
    isClubMember,
    fiscalYear,
    plan,
    isLoading: years.isLoading || plans.isLoading,
    isError: years.isError || plans.isError,
    canEdit,
    canSubmit: submitBlocker === null,
    submitBlocker,
    /** what a submit would create */
    submitKind: submitKind as 'ORIGIN' | 'RESUBMIT' | 'ADDITION',
    /** approved plan: edits go into an adjustment request */
    isAdjusting: approvedLike,
  };
}

export type CurrentPlan = ReturnType<typeof useCurrentPlan>;
