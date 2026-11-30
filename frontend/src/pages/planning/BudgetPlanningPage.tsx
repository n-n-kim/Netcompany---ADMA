import { SetupPlanView, useSetupPlanPage, useSubmitPlanNow } from '@/features/budget-planning';
import { Breadcrumbs } from '@/components/common/kit';

export default function BudgetPlanningPage() {
  const { plan, fiscalYear, noPlan, setupPlan, eventsPagination, setEventsPage, vendors, isLoading, saveAnnualPurchase, removeAnnualPurchase } =
    useSetupPlanPage();
  const submit = useSubmitPlanNow();

  return (
    <div className="flex flex-col gap-4 -m-6 min-h-[calc(100vh-56px)]">
      {/* Page title bar */}
      <div className="px-6 pt-5 pb-3 bg-white border-b border-[#EDF2F7]">
        <Breadcrumbs items={[{ label: 'Budget Planning' }, { label: 'Setup Plan' }]} />
        <div className="flex items-end justify-between mt-1">
          <h1 className="text-[22px] font-bold tracking-tight text-text-primary">
            Setup Plan{' '}
            {fiscalYear?.year && <span className="text-[16px] font-medium text-text-muted">(FY{fiscalYear.year})</span>}
          </h1>
          {isLoading && (
            <span className="text-[12px] text-text-muted flex items-center gap-1.5 pb-1">
              <span className="w-2.5 h-2.5 border-2 border-[#103633] border-t-transparent rounded-full animate-spin" />
              Syncing data...
            </span>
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
