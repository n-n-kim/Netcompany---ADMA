import { useMemo } from 'react';
import { toast } from 'sonner';
import { useAuthStore } from '@/stores/useAuthStore';
import { SetupPlanView } from '@/features/budget-planning/components/SetupPlanView';
import { MOCK_SETUP_PLAN } from '@/features/budget-planning/mockData';
import {
  useGetBudgetPlans,
  useGetVersionDetail,
  useSubmitBudgetPlanVersion,
  useCreateAnnualPurchase,
  useDeleteAnnualPurchase,
} from '@/features/budget-planning';
import type { SetupPlan, BudgetEvent, AnnualPurchaseItem, PlanStatus, EventFrequency } from '@/features/budget-planning/types';

export default function BudgetPlanningPage() {
  const { user } = useAuthStore();

  // 1. Fetch budget plans for current club
  const { data: budgetPlans, isLoading: isLoadingPlans } = useGetBudgetPlans(
    user?.clubId ? { clubId: user.clubId } : undefined,
  );

  const activePlan = budgetPlans && budgetPlans.length > 0 ? budgetPlans[0] : null;
  const versionId = activePlan?.draftVersionId || activePlan?.latestSubmittedVersionId;

  // 2. Fetch version details
  const { data: versionDetail, isLoading: isLoadingVersion } = useGetVersionDetail(versionId || undefined);

  // 3. Mutations
  const submitPlanMutation = useSubmitBudgetPlanVersion();
  const createAnnualPurchaseMutation = useCreateAnnualPurchase();
  const deleteAnnualPurchaseMutation = useDeleteAnnualPurchase();

  // 4. Construct live SetupPlan data
  const planData: SetupPlan = useMemo(() => {
    if (!activePlan) {
      return {
        id: '',
        fiscalYear: new Date().getFullYear(),
        status: 'DRAFT',
        deadline: '2026-12-31',
        daysRemaining: 0,
        events: [],
        annualPurchases: [],
        submittedTo: 'Student Affairs Office',
      };
    }

    if (!versionDetail) {
      return {
        id: activePlan.id,
        fiscalYear: activePlan.fiscalYear || new Date().getFullYear(),
        status: (activePlan.status as PlanStatus) || 'DRAFT',
        deadline: activePlan.submissionDeadlineDate || '2026-12-31',
        daysRemaining: activePlan.daysRemaining ?? 0,
        events: [],
        annualPurchases: [],
        submittedTo: 'Student Affairs Office',
      };
    }

    const mappedEvents: BudgetEvent[] = (versionDetail.events || []).map((e) => {
      const freq = (e.frequency as EventFrequency) || 'WEEKLY';
      let freqLabel = 'Weekly';
      if (freq === 'WEEKLY') {
        const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        const weekdayArr: number[] = Array.isArray(e.byWeekday)
          ? e.byWeekday
          : typeof e.byWeekday === 'string'
          ? (e.byWeekday as string).replace(/[{}]/g, '').split(',').map(Number).filter((n) => !isNaN(n))
          : [];

        freqLabel = weekdayArr.length
          ? `Weekly (${weekdayArr.map((d: number) => (d >= 1 && d <= 7 ? days[d - 1] : days[d] ?? `Day ${d}`)).join(', ')})`
          : 'Weekly';
      } else if (freq === 'MONTHLY') {
        freqLabel = 'Monthly';
      } else if (freq === 'ONCE') {
        freqLabel = 'Once';
      }

      const dateStart = e.seriesStartDate
        ? String(e.seriesStartDate).substring(0, 10)
        : e.firstOccurrenceAt
        ? String(e.firstOccurrenceAt).substring(0, 10)
        : '—';
      const dateEnd = e.seriesEndDate
        ? String(e.seriesEndDate).substring(0, 10)
        : e.lastOccurrenceAt
        ? String(e.lastOccurrenceAt).substring(0, 10)
        : '—';

      const eventTotal = Number(e.eventTotal) || 0;
      const sessionCount = Number(e.sessionCount) || 0;
      const budgetPerSession = sessionCount > 0 ? Math.round(eventTotal / sessionCount) : eventTotal;

      return {
        id: e.id,
        name: e.title,
        category: 'Club Activities',
        frequency: freq,
        frequencyLabel: freqLabel,
        dateStart,
        dateEnd,
        status: (versionDetail.status || 'PLANNED') as PlanStatus,
        items: Number(e.itemCount) || 0,
        summary: {
          type: 'FIXED',
          status: (versionDetail.status || 'PLANNED') as PlanStatus,
          frequency: freqLabel,
          timeRange: e.sessionStartTime ? `${e.sessionStartTime} (${e.sessionDurationMinutes || 120}m)` : '—',
          budgetPerSession,
          annualBudget: eventTotal,
          sessionsPerYear: sessionCount,
          venue: {
            id: 'v-' + e.id,
            name: e.location || 'Venue',
            address: e.location || '',
          },
        },
        monthGroups: [],
      };
    });

    const mappedAnnualPurchases: AnnualPurchaseItem[] = (versionDetail.annualPurchases || []).map((ap) => ({
      id: ap.id,
      name: ap.name,
      category: 'Equipment',
      quantity: Number(ap.quantity) || 0,
      unitPrice: Number(ap.unitPrice) || 0,
      totalPrice: Number(ap.totalAmount) || (Number(ap.quantity || 0) * (Number(ap.unitPrice) || 0)),
      status: (versionDetail.status || 'PLANNED') as PlanStatus,
      description: ap.description || '',
    }));

    return {
      id: activePlan.id,
      fiscalYear: activePlan.fiscalYear || new Date().getFullYear(),
      status: (versionDetail.status || activePlan.status) as PlanStatus,
      deadline: activePlan.submissionDeadlineDate || '2026-10-31',
      daysRemaining: activePlan.daysRemaining ?? 18,
      events: mappedEvents,
      annualPurchases: mappedAnnualPurchases,
      submittedTo: 'Student Affairs Office',
    };
  }, [activePlan, versionDetail]);

  // Submit Plan Handler
  const handleSubmitPlan = async () => {
    if (!versionId) {
      toast.error('Draft plan version not found to submit!');
      return;
    }
    try {
      await submitPlanMutation.mutateAsync({
        versionId,
        body: {
          submissionReason: 'Annual budget plan submission for club',
        },
      });
      toast.success('Budget plan submitted successfully!');
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'An error occurred while submitting the plan.';
      toast.error(Array.isArray(msg) ? msg.join(', ') : msg);
    }
  };

  // Add Annual Purchase Handler
  const handleSaveAnnualPurchase = async (item: any) => {
    if (!versionId) return;
    try {
      await createAnnualPurchaseMutation.mutateAsync({
        versionId,
        body: {
          name: item.name,
          description: item.description || null,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        },
      });
      toast.success('Annual purchase item added successfully!');
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to create purchase item.';
      toast.error(Array.isArray(msg) ? msg.join(', ') : msg);
    }
  };

  // Delete Annual Purchase Handler
  const handleDeleteAnnualPurchase = async (itemId: string) => {
    if (!versionId) return;
    try {
      await deleteAnnualPurchaseMutation.mutateAsync({
        versionId,
        itemId,
      });
      toast.success('Annual purchase item deleted successfully!');
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to delete purchase item.';
      toast.error(Array.isArray(msg) ? msg.join(', ') : msg);
    }
  };

  const isLoading = isLoadingPlans || (Boolean(versionId) && isLoadingVersion);

  return (
    <div className="flex flex-col gap-4 -m-6 min-h-[calc(100vh-56px)]">
      {/* Page title bar */}
      <div className="px-6 pt-5 pb-3 bg-white border-b border-[#EDF2F7]">
        <p className="text-[11px] text-text-muted tracking-wide">
          Budget Planning › Setup Plan
        </p>
        <div className="flex items-end justify-between mt-1">
          <h1 className="text-[22px] font-bold tracking-tight text-text-primary">
            Setup Plan{' '}
            {activePlan?.fiscalYear && (
              <span className="text-[16px] font-medium text-text-muted">
                (FY{activePlan.fiscalYear})
              </span>
            )}
          </h1>
          {isLoading && (
            <span className="text-[12px] text-text-muted flex items-center gap-1.5 pb-1">
              <span className="w-2.5 h-2.5 border-2 border-[#103633] border-t-transparent rounded-full animate-spin" />
              Syncing data...
            </span>
          )}
        </div>
      </div>

      {/* Main content */}
      <SetupPlanView
        plan={planData}
        versionId={versionId || undefined}
        fiscalYearId={activePlan?.fiscalYearId}
        onSubmitPlan={handleSubmitPlan}
        isSubmittingPlan={submitPlanMutation.isPending}
        onSaveAnnualPurchase={handleSaveAnnualPurchase}
        onDeleteAnnualPurchase={handleDeleteAnnualPurchase}
      />
    </div>
  );
}
