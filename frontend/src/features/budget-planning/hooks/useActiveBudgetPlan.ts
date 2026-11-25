import { useMemo } from 'react';
import { useGetFiscalYearList } from '@/features/fiscal-year';
import { useGetBudgetPlans, useGetBudgetPlanVersions } from './useBudgetPlanning';

/**
 * The plan a club owner is working on: the club's plan of the newest PUBLISHED fiscal year
 * (or the one asked for through `fiscalYearId`, when the club really has a plan for it), plus the version to show/edit
 * (the DRAFT if there is one, otherwise the newest version).
 */
export function useActiveBudgetPlan(
  clubId?: string | null,
  /** The year the user picked (by id or by year number). Without it: the newest PUBLISHED year. */
  requested: { fiscalYearId?: string | null; year?: number | null } = {},
) {
  const { fiscalYearId, year } = requested;
  // Always load all the club's plans: a `fiscalYearId` from an old URL must not hide the real ones.
  const plansQuery = useGetBudgetPlans({ clubId: clubId ?? undefined, limit: 50 }, Boolean(clubId));
  const fiscalYearsQuery = useGetFiscalYearList({ limit: 20 });

  const fiscalYears = fiscalYearsQuery.data?.fiscalYearList;
  const plans = plansQuery.data;

  const { plan, fiscalYear, noPlanForRequestedYear } = useMemo(() => {
    if (!plans || !fiscalYears) return { plan: undefined, fiscalYear: undefined, noPlanForRequestedYear: false };

    // A year that really exists is respected strictly: no plan for it means no plan (plans are created
    // when a fiscal year is published), never a silent fallback to another year.
    // An id that matches nothing (stale link) is ignored.
    const asked = fiscalYears.find((fy) => (fiscalYearId ? fy.id === fiscalYearId : year != null && fy.year === year));
    if (asked) {
      const askedPlan = plans.find((p) => p.fiscalYearId === asked.id);
      return { plan: askedPlan, fiscalYear: asked, noPlanForRequestedYear: !askedPlan };
    }

    // Nothing asked: always the current fiscal year (the one running today, else the one numbered like
    // the calendar year). No plan for it -> no plan, never a fallback to another year.
    const today = new Date().toISOString().slice(0, 10);
    const current =
      fiscalYears.find((fy) => fy.startedDate?.slice(0, 10) <= today && today <= fy.endedDate?.slice(0, 10)) ??
      fiscalYears.find((fy) => fy.year === new Date().getFullYear());
    const currentPlan = current ? plans.find((p) => p.fiscalYearId === current.id) : undefined;
    return { plan: currentPlan, fiscalYear: current, noPlanForRequestedYear: !currentPlan };
  }, [plans, fiscalYears, fiscalYearId, year]);

  const versionsQuery = useGetBudgetPlanVersions(plan?.id);
  const draftVersion = versionsQuery.data?.find((v) => v.status === 'DRAFT');
  const version = draftVersion ?? versionsQuery.data?.[0];
  // Some version of this plan was already submitted (a revision draft may sit on top of it)
  const hasSubmittedVersion = Boolean(versionsQuery.data?.some((v) => v.status !== 'DRAFT'));

  return {
    plan,
    fiscalYear,
    noPlanForRequestedYear,
    hasSubmittedVersion,
    version,
    draftVersion,
    isLoading:
      (Boolean(clubId) && plansQuery.isLoading) ||
      fiscalYearsQuery.isLoading ||
      (Boolean(plan) && versionsQuery.isLoading),
    isError: plansQuery.isError || fiscalYearsQuery.isError || versionsQuery.isError,
  };
}
