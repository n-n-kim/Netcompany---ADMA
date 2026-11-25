import { useEffect, useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/utils/api-error';
import { planningApi, planningKeys, type AnnualInput, type EventBudgetSummary } from '../api/planningApi';
import { useAnnual, useEvents, useOccurrences, usePlanningMutation, usePlanSummary, useVendors } from '../api/usePlanning';
import { buildSetupPlan } from '../utils/buildSetupPlan';
import { useCurrentPlan } from './useCurrentPlan';

/** Everything the "Setup Plan" screen needs: the plan view model plus its actions. */
export function useSetupPlanPage() {
  const current = useCurrentPlan();
  const plan = current.plan;

  // Page of the events list, kept in the URL (?eventsPage=2) so it survives a reload.
  const [searchParams, setSearchParams] = useSearchParams();
  const eventsPage = Math.max(1, Number(searchParams.get('eventsPage')) || 1);
  const setEventsPage = (page: number) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (page <= 1) next.delete('eventsPage');
        else next.set('eventsPage', String(page));
        return next;
      },
      { replace: true },
    );

  const eventsQuery = useEvents(plan?.id, eventsPage);
  const events = useMemo(() => eventsQuery.data?.rows ?? [], [eventsQuery.data]);
  const eventsPagination = eventsQuery.data?.pagination;

  // The page no longer exists (e.g. its last event was deleted): go to the last one.
  useEffect(() => {
    if (eventsPagination && eventsPagination.totalPages > 0 && eventsPage > eventsPagination.totalPages) {
      setEventsPage(eventsPagination.totalPages);
    }
  }, [eventsPagination?.totalPages, eventsPage]);

  const eventIds = useMemo(() => events.map((e) => e.id), [events]);
  const occurrences = useOccurrences(eventIds);
  const annual = useAnnual(plan?.id);
  const vendors = useVendors();
  const summary = usePlanSummary(plan?.id);
  // One budget summary per event: total, per date and item counts (server-side calculation).
  const budgetQueries = useQueries({
    queries: eventIds.map((id) => ({ queryKey: planningKeys.eventBudget(id), queryFn: () => planningApi.eventBudget(id) })),
  });
  const budgetStamp = budgetQueries.map((q) => q.dataUpdatedAt).join(',');
  const summaries = useMemo(
    () => new Map(budgetQueries.flatMap((q): Array<[string, EventBudgetSummary]> => (q.data ? [[q.data.eventId, q.data]] : []))),
    [budgetStamp],
  );

  const setupPlan = useMemo(
    () =>
      buildSetupPlan({
        plan,
        fiscalYear: current.fiscalYear,
        events,
        occurrences: occurrences.data ?? [],
        summaries,
        annualPurchases: annual.data ?? [],
        total: summary.data?.grandTotal ?? 0,
        canEdit: current.canEdit,
        submitBlocker: current.submitBlocker,
        submitKind: current.submitKind,
      }),
    [plan, current.fiscalYear, events, occurrences.data, summaries, annual.data, summary.data, current.canEdit, current.submitBlocker, current.submitKind],
  );

  const createAnnual = usePlanningMutation((body: AnnualInput) => planningApi.createAnnual(plan!.id, body));
  const updateAnnual = usePlanningMutation(({ id, body }: { id: string; body: Partial<AnnualInput> }) => planningApi.updateAnnual(id, body));
  const deleteAnnual = usePlanningMutation((id: string) => planningApi.deleteAnnual(id));

  const saveAnnualPurchase = async (item: { id?: string; name: string; description?: string; vendorId?: string; quantity: number; unitPrice: number }) => {
    if (!plan) return;
    const body = {
      name: item.name,
      description: item.description || null,
      vendorId: item.vendorId || null,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    };
    try {
      if (item.id) await updateAnnual.mutateAsync({ id: item.id, body });
      else await createAnnual.mutateAsync({ ...body, code: null, unit: null, expectedMonth: null });
      toast.success(item.id ? 'Annual purchase item updated.' : 'Annual purchase item added.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not save the purchase item.'));
      throw error;
    }
  };

  const removeAnnualPurchase = async (id: string) => {
    try {
      await deleteAnnual.mutateAsync(id);
      toast.success('Annual purchase item deleted.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not delete the purchase item.'));
    }
  };

  return {
    plan,
    fiscalYear: current.fiscalYear,
    vendors: vendors.data ?? [],
    setupPlan,
    eventsPagination,
    setEventsPage,
    noPlan: !current.isLoading && !plan,
    isLoading: current.isLoading || (Boolean(plan) && (eventsQuery.isLoading || annual.isLoading)),
    saveAnnualPurchase,
    removeAnnualPurchase,
  };
}
