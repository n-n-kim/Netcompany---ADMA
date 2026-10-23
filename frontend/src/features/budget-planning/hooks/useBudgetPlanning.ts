import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createAnnualPurchaseApi,
  deleteAnnualPurchaseApi,
  getAnnualPurchasesApi,
  getBudgetPlanApi,
  getBudgetPlanVersionApi,
  getBudgetPlanVersionsApi,
  getBudgetPlansApi,
  submitVersionApi,
  updateAnnualPurchaseApi,
  type AnnualPurchaseInput,
  type BudgetPlanQuery,
} from '../api/budget-planning.api';
import {
  createRecurrenceExceptionApi,
  deleteRecurrenceExceptionApi,
  getAgendaItemsApi,
  getClubMembersApi,
  getContributorAssignmentsApi,
  getEventApi,
  getEventSessionsApi,
  EVENTS_PAGE_SIZE,
  getEventsApi,
  getRecurrenceExceptionsApi,
  getRecurrenceRulesApi,
  previewRecurrenceApi,
  updateRecurrenceExceptionApi,
  type RecurrenceExceptionInput,
} from '../api/events.api';
import {
  createItemBreakdownApi,
  getEventBudgetSummaryApi,
  getEventItemsApi,
  getItemBreakdownsApi,
  getPlannedOccurrenceItemsApi,
} from '../api/items.api';
import {
  createVendorApi,
  deleteVendorApi,
  getVendorsApi,
  updateVendorApi,
  type VendorInput,
} from '../api/vendors.api';
import type { RecurrenceRuleInput } from '../api/api.types';

// ─── Query keys ───────────────────────────────────────────────────────────────

export const budgetPlanKeys = {
  all: ['budget-plans'] as const,
  plans: (params?: BudgetPlanQuery) => [...budgetPlanKeys.all, 'plans', params] as const,
  plan: (id: string) => [...budgetPlanKeys.all, 'plan', id] as const,
  versions: (planId: string) => [...budgetPlanKeys.all, 'versions', planId] as const,
  version: (id: string) => [...budgetPlanKeys.all, 'version', id] as const,
  annual: (versionId: string) => [...budgetPlanKeys.all, 'annual', versionId] as const,
};

export const eventKeys = {
  all: ['events'] as const,
  byVersion: (versionId: string) => [...eventKeys.all, 'version', versionId] as const,
  detail: (id: string) => [...eventKeys.all, 'detail', id] as const,
  sessions: (id: string) => [...eventKeys.all, 'sessions', id] as const,
  // children of a set of events, keyed by the ids so they refetch when the list changes
  rules: (ids: string[]) => [...eventKeys.all, 'rules', ...ids] as const,
  exceptions: (ids: string[]) => [...eventKeys.all, 'exceptions', ...ids] as const,
  agenda: (ids: string[]) => [...eventKeys.all, 'agenda', ...ids] as const,
  contributors: (ids: string[]) => [...eventKeys.all, 'contributors', ...ids] as const,
  items: (id: string) => [...eventKeys.all, 'items', id] as const,
  exclusions: (id: string) => [...eventKeys.all, 'exclusions', id] as const,
  budgetSummary: (id: string) => [...eventKeys.all, 'budget-summary', id] as const,
};

export const vendorKeys = {
  all: ['vendors'] as const,
  byVersion: (versionId: string) => [...vendorKeys.all, 'version', versionId] as const,
};

export const referenceKeys = {
  breakdowns: (type?: string) => ['item-breakdowns', type] as const,
  clubMembers: (clubId: string) => ['club-members', clubId] as const,
};

// ─── Plans & versions ─────────────────────────────────────────────────────────

export function useGetBudgetPlans(params?: BudgetPlanQuery, enabled = true) {
  return useQuery({
    queryKey: budgetPlanKeys.plans(params),
    queryFn: () => getBudgetPlansApi(params),
    enabled,
    select: (res) => res.items,
  });
}

export function useGetBudgetPlan(planId?: string) {
  return useQuery({
    queryKey: budgetPlanKeys.plan(planId ?? ''),
    queryFn: () => getBudgetPlanApi(planId!),
    enabled: Boolean(planId),
  });
}

/** Versions of a plan, newest first. */
export function useGetBudgetPlanVersions(planId?: string) {
  return useQuery({
    queryKey: budgetPlanKeys.versions(planId ?? ''),
    queryFn: () => getBudgetPlanVersionsApi({ budgetPlanId: planId, limit: 50 }),
    enabled: Boolean(planId),
    select: (res) => res.items,
  });
}

export function useGetVersionDetail(versionId?: string) {
  return useQuery({
    queryKey: budgetPlanKeys.version(versionId ?? ''),
    queryFn: () => getBudgetPlanVersionApi(versionId!),
    enabled: Boolean(versionId),
  });
}

export function useSubmitBudgetPlanVersion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (versionId: string) => submitVersionApi(versionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: budgetPlanKeys.all });
    },
  });
}

// ─── Annual purchases ─────────────────────────────────────────────────────────

export function useGetAnnualPurchases(versionId?: string) {
  return useQuery({
    queryKey: budgetPlanKeys.annual(versionId ?? ''),
    queryFn: () => getAnnualPurchasesApi(versionId!),
    enabled: Boolean(versionId),
  });
}

export function useCreateAnnualPurchase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ versionId, body }: { versionId: string; body: AnnualPurchaseInput }) =>
      createAnnualPurchaseApi(versionId, body),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: budgetPlanKeys.annual(vars.versionId) });
    },
  });
}

export function useUpdateAnnualPurchase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ itemId, body }: { versionId: string; itemId: string; body: Partial<AnnualPurchaseInput> }) =>
      updateAnnualPurchaseApi(itemId, body),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: budgetPlanKeys.annual(vars.versionId) });
    },
  });
}

export function useDeleteAnnualPurchase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ itemId }: { versionId: string; itemId: string }) => deleteAnnualPurchaseApi(itemId),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: budgetPlanKeys.annual(vars.versionId) });
    },
  });
}

// ─── Events and their children ────────────────────────────────────────────────

/** One page of the version's events (server-side pagination). */
export function useGetEvents(versionId?: string, page = 1, limit = EVENTS_PAGE_SIZE) {
  return useQuery({
    queryKey: [...eventKeys.byVersion(versionId ?? ''), page, limit] as const,
    queryFn: () => getEventsApi(versionId!, { page, limit }),
    enabled: Boolean(versionId),
    placeholderData: keepPreviousData, // keep showing the old page while the next one loads
  });
}

export function useGetEvent(eventId?: string) {
  return useQuery({
    queryKey: eventKeys.detail(eventId ?? ''),
    queryFn: () => getEventApi(eventId!),
    enabled: Boolean(eventId),
  });
}

export function useGetEventSessions(eventId?: string, range?: { from?: string; to?: string }) {
  return useQuery({
    queryKey: [...eventKeys.sessions(eventId ?? ''), range] as const,
    queryFn: () => getEventSessionsApi(eventId!, range),
    enabled: Boolean(eventId),
  });
}

export function useGetRecurrenceRules(eventIds: string[]) {
  return useQuery({
    queryKey: eventKeys.rules(eventIds),
    queryFn: () => getRecurrenceRulesApi(eventIds),
    enabled: eventIds.length > 0,
  });
}

export function useGetRecurrenceExceptions(eventIds: string[]) {
  return useQuery({
    queryKey: eventKeys.exceptions(eventIds),
    queryFn: () => getRecurrenceExceptionsApi(eventIds),
    enabled: eventIds.length > 0,
  });
}

export function useGetAgendaItems(eventIds: string[]) {
  return useQuery({
    queryKey: eventKeys.agenda(eventIds),
    queryFn: () => getAgendaItemsApi(eventIds),
    enabled: eventIds.length > 0,
  });
}

/** The plan's vendor list. */
export function useGetVendors(versionId?: string) {
  return useQuery({
    queryKey: vendorKeys.byVersion(versionId ?? ''),
    queryFn: () => getVendorsApi(versionId!),
    enabled: Boolean(versionId),
  });
}

export function useCreateVendor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ versionId, body }: { versionId: string; body: VendorInput }) => createVendorApi(versionId, body),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: vendorKeys.byVersion(vars.versionId) });
    },
  });
}

export function useUpdateVendor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { versionId: string; id: string; body: Partial<VendorInput> }) => updateVendorApi(id, body),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: vendorKeys.byVersion(vars.versionId) });
    },
  });
}

export function useDeleteVendor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id }: { versionId: string; id: string }) => deleteVendorApi(id),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: vendorKeys.byVersion(vars.versionId) });
    },
  });
}

export function useGetContributorAssignments(eventIds: string[]) {
  return useQuery({
    queryKey: eventKeys.contributors(eventIds),
    queryFn: () => getContributorAssignmentsApi(eventIds),
    enabled: eventIds.length > 0,
  });
}

/** Skip / reschedule a single session. Refreshes sessions and the rule's derived columns. */
export function useCreateRecurrenceException() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ eventId, body }: { eventId: string; body: RecurrenceExceptionInput }) =>
      createRecurrenceExceptionApi(eventId, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: eventKeys.all });
    },
  });
}

export function useUpdateRecurrenceException() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ exceptionId, body }: { exceptionId: string; body: Partial<Omit<RecurrenceExceptionInput, 'originalDate'>> }) =>
      updateRecurrenceExceptionApi(exceptionId, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: eventKeys.all });
    },
  });
}

/** Undo a skip / reschedule: the session returns to what the rule generates. */
export function useDeleteRecurrenceException() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (exceptionId: string) => deleteRecurrenceExceptionApi(exceptionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: eventKeys.all });
    },
  });
}

/** Server-side schedule preview (validates against the fiscal year). Does not write anything. */
export function usePreviewRecurrence() {
  return useMutation({
    mutationFn: ({ fiscalYearId, rule }: { fiscalYearId: string; rule: RecurrenceRuleInput }) =>
      previewRecurrenceApi(fiscalYearId, rule),
  });
}

// ─── Reference data ───────────────────────────────────────────────────────────

export function useGetClubMembers(clubId?: string) {
  return useQuery({
    queryKey: referenceKeys.clubMembers(clubId ?? ''),
    queryFn: () => getClubMembersApi(clubId!),
    enabled: Boolean(clubId),
  });
}

// ─── Event budget (items, per-session exclusions, totals) ─────────────────────

export function useGetItemBreakdowns(type?: 'EVENT' | 'ANNUAL_PURCHASE') {
  return useQuery({
    queryKey: referenceKeys.breakdowns(type),
    queryFn: () => getItemBreakdownsApi(type),
    staleTime: Infinity, // seeded reference data
  });
}

export function useCreateItemBreakdown() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => createItemBreakdownApi(name),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: referenceKeys.breakdowns('EVENT') });
    },
  });
}

export function useGetEventItems(eventId?: string) {
  return useQuery({
    queryKey: eventKeys.items(eventId ?? ''),
    queryFn: () => getEventItemsApi(eventId!),
    enabled: Boolean(eventId),
  });
}

export function useGetPlannedOccurrenceItems(eventId?: string) {
  return useQuery({
    queryKey: eventKeys.exclusions(eventId ?? ''),
    queryFn: () => getPlannedOccurrenceItemsApi(eventId!),
    enabled: Boolean(eventId),
  });
}

export function useGetEventBudgetSummary(eventId?: string) {
  return useQuery({
    queryKey: eventKeys.budgetSummary(eventId ?? ''),
    queryFn: () => getEventBudgetSummaryApi(eventId!),
    enabled: Boolean(eventId),
  });
}
