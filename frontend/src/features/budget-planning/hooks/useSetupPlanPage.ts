import { useEffect, useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { useTargetedFiscalYear } from '@/features/fiscal-year';
import { toast } from 'sonner';
import { useAuthStore } from '@/stores/useAuthStore';
import { getApiErrorMessages } from '@/utils/api-error';
import { useActiveBudgetPlan } from './useActiveBudgetPlan';
import { getEventBudgetSummaryApi } from '../api/items.api';
import { getEventSessionsApi } from '../api/events.api';
import {
  eventKeys,
  useCreateAnnualPurchase,
  useCreateVendor,
  useDeleteAnnualPurchase,
  useDeleteVendor,
  useGetVendors,
  useUpdateVendor,
  useGetAnnualPurchases,
  useGetEvents,
  useGetRecurrenceRules,
  useSubmitBudgetPlanVersion,
} from './useBudgetPlanning';
import { buildSetupPlan } from '../utils/buildSetupPlan';
import type { AnnualPurchaseInput } from '../api/budget-planning.api';
import type { VendorInput } from '../api/vendors.api';
import type { SetupPlan } from '../types';

/** Everything the "Setup Plan" screen needs: the plan view model plus its actions. */
export function useSetupPlanPage() {
  const user = useAuthStore((s) => s.user);
  // The fiscal year picked in the header (?fiscalYearId=<uuid>)
  const { fiscalYearId: targetedFiscalYearId, setFiscalYearId } = useTargetedFiscalYear();
  const {
    plan,
    fiscalYear,
    noPlanForRequestedYear,
    hasSubmittedVersion,
    version,
    draftVersion,
    isLoading: isLoadingPlan,
    isError,
  } = useActiveBudgetPlan(user?.clubId, { fiscalYearId: targetedFiscalYearId });

  // No year in the URL yet: the plan shown is the club's newest published one, so make the header say so
  // (it would otherwise default to the newest year overall, which may have no plan).
  useEffect(() => {
    if (targetedFiscalYearId == null && fiscalYear) setFiscalYearId(fiscalYear.id);
  }, [targetedFiscalYearId, fiscalYear, setFiscalYearId]);

  const versionId = version?.id;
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

  const eventsQuery = useGetEvents(versionId, eventsPage);
  const events = useMemo(() => eventsQuery.data?.items ?? [], [eventsQuery.data]);
  const eventsPagination = eventsQuery.data?.pagination;

  // The page no longer exists (e.g. the last event of it was deleted): go to the last one.
  useEffect(() => {
    if (eventsPagination && eventsPagination.totalPages > 0 && eventsPage > eventsPagination.totalPages) {
      setEventsPage(eventsPagination.totalPages);
    }
  }, [eventsPagination?.totalPages, eventsPage]);

  const eventIds = useMemo(() => events.map((e) => e.id), [events]);
  const rulesQuery = useGetRecurrenceRules(eventIds);
  const annualQuery = useGetAnnualPurchases(versionId);
  const vendorsQuery = useGetVendors(versionId);
  const createVendor = useCreateVendor();
  const updateVendor = useUpdateVendor();
  const deleteVendor = useDeleteVendor();
  // One summary per event: item count and money per event (server-side calculation).
  const summaryQueries = useQueries({
    queries: eventIds.map((id) => ({
      queryKey: eventKeys.budgetSummary(id),
      queryFn: () => getEventBudgetSummaryApi(id),
    })),
  });
  // Sessions of each event, to list a repeating event month by month.
  const sessionQueries = useQueries({
    queries: eventIds.map((id) => ({
      queryKey: [...eventKeys.sessions(id), undefined] as const,
      queryFn: () => getEventSessionsApi(id),
    })),
  });
  const sessionsByEvent = useMemo(
    () => new Map(eventIds.map((id, i) => [id, sessionQueries[i]?.data ?? []])),
    [eventIds, sessionQueries.map((q) => q.dataUpdatedAt).join(',')],
  );
  const summaries = useMemo(
    () => summaryQueries.flatMap((q) => (q.data ? [q.data] : [])),
    [summaryQueries.map((q) => q.dataUpdatedAt).join(',')],
  );

  const submitMutation = useSubmitBudgetPlanVersion();
  const createAnnual = useCreateAnnualPurchase();
  const deleteAnnual = useDeleteAnnualPurchase();

  const setupPlan: SetupPlan = useMemo(
    () =>
      buildSetupPlan({
        planId: plan?.id ?? '',
        year: fiscalYear?.year,
        deadline: fiscalYear?.submissionDeadlineDate,
        version,
        events,
        rules: rulesQuery.data ?? [],
        annualPurchases: annualQuery.data?.items ?? [],
        summaries,
        sessionsByEvent,
        fiscalYearStatus: fiscalYear?.status,
        hasSubmittedVersion,
      }),
    [plan?.id, fiscalYear, version, events, rulesQuery.data, annualQuery.data, summaries, sessionsByEvent, hasSubmittedVersion],
  );

  const submit = async () => {
    if (!draftVersion) {
      toast.error('There is no draft version to submit.');
      return;
    }
    try {
      await submitMutation.mutateAsync(draftVersion.id);
      toast.success('Budget plan submitted successfully!');
    } catch (error) {
      // 422 lists every problem (event without schedule, agenda outside the session, …)
      const messages = getApiErrorMessages(error, 'Could not submit the plan.');
      toast.error(messages[0], {
        description: messages.length > 1 ? messages.slice(1, 4).join('\n') : undefined,
      });
    }
  };

  const saveAnnualPurchase = async (item: AnnualPurchaseInput) => {
    if (!draftVersion) return;
    try {
      await createAnnual.mutateAsync({
        versionId: draftVersion.id,
        body: {
          name: item.name,
          description: item.description || null,
          vendorId: item.vendorId || null,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        },
      });
      toast.success('Annual purchase item added successfully!');
    } catch (error) {
      toast.error(getApiErrorMessages(error, 'Failed to create purchase item.')[0]);
    }
  };

  const removeAnnualPurchase = async (itemId: string) => {
    if (!draftVersion) return;
    try {
      await deleteAnnual.mutateAsync({ versionId: draftVersion.id, itemId });
      toast.success('Annual purchase item deleted successfully!');
    } catch (error) {
      toast.error(getApiErrorMessages(error, 'Failed to delete purchase item.')[0]);
    }
  };

  // Vendors: true when the change went through (the form stays open otherwise)
  const saveVendor = async (body: VendorInput): Promise<boolean> => {
    if (!draftVersion) return false;
    try {
      await createVendor.mutateAsync({ versionId: draftVersion.id, body });
      toast.success('Vendor added.');
      return true;
    } catch (error) {
      toast.error(getApiErrorMessages(error, 'Could not add the vendor.')[0]);
      return false;
    }
  };

  const editVendor = async (id: string, body: VendorInput): Promise<boolean> => {
    if (!draftVersion) return false;
    try {
      await updateVendor.mutateAsync({ versionId: draftVersion.id, id, body });
      toast.success('Vendor updated.');
      return true;
    } catch (error) {
      toast.error(getApiErrorMessages(error, 'Could not update the vendor.')[0]);
      return false;
    }
  };

  const removeVendor = async (id: string) => {
    if (!draftVersion) return;
    try {
      await deleteVendor.mutateAsync({ versionId: draftVersion.id, id });
      toast.success('Vendor deleted.');
    } catch (error) {
      // 409: an event item or an annual purchase still uses it
      toast.error(getApiErrorMessages(error, 'Could not delete the vendor.')[0]);
    }
  };

  return {
    plan,
    fiscalYear,
    vendors: vendorsQuery.data ?? [],
    saveVendor,
    editVendor,
    removeVendor,
    /** The selected fiscal year exists but the club has no plan for it (not published yet). */
    noPlanForRequestedYear,
    setupPlan,
    /** Pagination of the events list and how to change page. */
    eventsPagination,
    setEventsPage,
    /** The DRAFT version (editable). Undefined when the plan only has submitted versions. */
    draftVersionId: draftVersion?.id,
    fiscalYearId: plan?.fiscalYearId,
    isLoading:
      isLoadingPlan ||
      (Boolean(versionId) && (eventsQuery.isLoading || annualQuery.isLoading)) ||
      (eventIds.length > 0 && (rulesQuery.isLoading || summaryQueries.some((q) => q.isLoading))),
    isError: isError || eventsQuery.isError,
    isSubmitting: submitMutation.isPending,
    submit,
    saveAnnualPurchase,
    removeAnnualPurchase,
  };
}
