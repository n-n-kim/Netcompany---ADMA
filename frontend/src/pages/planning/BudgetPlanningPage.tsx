import {
  DeadlineCountdown,
  SetupPlanView,
  useSetupPlanPage,
  useSubmitPlanNow,
} from '@/features/budget-planning';
import { Breadcrumbs } from '@/components/common/kit';

export default function BudgetPlanningPage() {
  const {
    plan,
    fiscalYear,
    noPlan,
    setupPlan,
    eventsPagination,
    setEventsPage,
    vendors,
    isLoading,
    saveAnnualPurchase,
    removeAnnualPurchase,
  } = useSetupPlanPage();
  const submit = useSubmitPlanNow();

  return (
    <div className="-m-6 flex min-h-[calc(100vh-56px)] flex-col gap-4">
      {/* Page title bar */}
      <div className="flex items-center justify-between gap-4 border-b border-[#EDF2F7] bg-white px-6 pt-5 pb-3">
        <div>
          <Breadcrumbs items={[{ label: 'Budget Planning' }, { label: 'Setup Plan' }]} />
          <h1 className="mt-1 text-[22px] font-bold tracking-tight text-text-primary">
            Setup Plan{' '}
            {fiscalYear?.year && (
              <span className="text-[16px] font-medium text-text-muted">(FY{fiscalYear.year})</span>
            )}
          </h1>
        </div>
        <div className="flex items-center gap-4">
          {isLoading && (
            <span className="flex items-center gap-1.5 pb-1 text-[12px] text-text-muted">
              <span className="h-2.5 w-2.5 animate-spin rounded-full border-2 border-[#103633] border-t-transparent" />
              Syncing data...
            </span>
          )}
          {fiscalYear?.planningDeadlineDate && (
            <DeadlineCountdown deadline={fiscalYear.planningDeadlineDate} />
          )}
        </div>
      </div>

      {noPlan && (
        <div className="mx-6 rounded-md border border-[#FBD38D] bg-[#FFFAF0] px-4 py-3 text-[13px] text-[#9C4221]">
          {fiscalYear
            ? `Your club has no budget plan for FY${fiscalYear.year} yet. It is created automatically for every club.`
            : 'There is no fiscal year open for planning yet.'}
        </div>
      )}

      <SetupPlanView
        plan={setupPlan}
        onSubmitPlan={() => plan && submit.send(plan.id, setupPlan.submitKind)}
        isSubmittingPlan={submit.isPending}
        onSaveAnnualPurchase={saveAnnualPurchase}
        onDeleteAnnualPurchase={removeAnnualPurchase}
        eventsPagination={eventsPagination}
        onEventsPageChange={setEventsPage}
        vendors={vendors}
      />
    </div>
  );
}
