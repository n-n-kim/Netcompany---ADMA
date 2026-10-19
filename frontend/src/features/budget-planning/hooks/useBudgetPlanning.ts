import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getBudgetPlansApi,
  getBudgetPlanDetailApi,
  getVersionDetailApi,
  submitVersionApi,
  getVersionValidationApi,
  getItemBreakdownsApi,
  getClubMembersApi,
  previewRecurrenceApi,
  createEventApi,
  updateEventApi,
  getEventDetailApi,
  getEventSessionsApi,
  getEventItemsApi,
  updateEventItemsApi,
  updateItemSelectionsApi,
  getAnnualPurchasesApi,
  createAnnualPurchaseApi,
  deleteAnnualPurchaseApi,
} from '../api/budget-planning.api';

export const budgetPlanKeys = {
  all: ['budget-plans'] as const,
  list: (params?: any) => [...budgetPlanKeys.all, 'list', params] as const,
  detail: (id: string) => [...budgetPlanKeys.all, 'detail', id] as const,
  version: (id: string) => [...budgetPlanKeys.all, 'version', id] as const,
  breakdowns: (type?: string) => ['item-breakdowns', type] as const,
  clubMembers: (clubId: string) => ['club-members', clubId] as const,
  eventDetail: (eventId: string) => ['events', 'detail', eventId] as const,
  eventSessions: (eventId: string) => ['events', 'sessions', eventId] as const,
  eventItems: (eventId: string) => ['events', 'items', eventId] as const,
};

export function useGetBudgetPlans(params?: { fiscalYearId?: string; clubId?: string; status?: string }) {
  return useQuery({
    queryKey: budgetPlanKeys.list(params),
    queryFn: () => getBudgetPlansApi(params),
  });
}

export function useGetBudgetPlanDetail(planId?: string) {
  return useQuery({
    queryKey: budgetPlanKeys.detail(planId || ''),
    queryFn: () => getBudgetPlanDetailApi(planId!),
    enabled: Boolean(planId),
  });
}

export function useGetVersionDetail(versionId?: string) {
  return useQuery({
    queryKey: budgetPlanKeys.version(versionId || ''),
    queryFn: () => getVersionDetailApi(versionId!),
    enabled: Boolean(versionId),
  });
}

export function useSubmitBudgetPlanVersion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ versionId, body }: { versionId: string; body?: { submissionReason?: string; changeSummary?: string } }) =>
      submitVersionApi(versionId, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: budgetPlanKeys.all });
    },
  });
}

export function useGetItemBreakdowns(type?: 'EVENT' | 'ANNUAL_PURCHASE') {
  return useQuery({
    queryKey: budgetPlanKeys.breakdowns(type),
    queryFn: () => getItemBreakdownsApi(type),
  });
}

export function useGetClubMembers(clubId?: string) {
  return useQuery({
    queryKey: budgetPlanKeys.clubMembers(clubId || ''),
    queryFn: () => getClubMembersApi(clubId!),
    enabled: Boolean(clubId),
  });
}

export function useCreateEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ versionId, body }: { versionId: string; body: any }) =>
      createEventApi(versionId, body),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: budgetPlanKeys.version(vars.versionId) });
    },
  });
}

export function useUpdateEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ eventId, body }: { eventId: string; body: any }) =>
      updateEventApi(eventId, body),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: budgetPlanKeys.eventDetail(vars.eventId) });
      queryClient.invalidateQueries({ queryKey: budgetPlanKeys.all });
    },
  });
}

export function useGetEventDetail(eventId?: string) {
  return useQuery({
    queryKey: budgetPlanKeys.eventDetail(eventId || ''),
    queryFn: () => getEventDetailApi(eventId!),
    enabled: Boolean(eventId),
  });
}

export function useGetEventSessions(eventId?: string) {
  return useQuery({
    queryKey: budgetPlanKeys.eventSessions(eventId || ''),
    queryFn: () => getEventSessionsApi(eventId!),
    enabled: Boolean(eventId),
  });
}

export function useGetEventItems(eventId?: string) {
  return useQuery({
    queryKey: budgetPlanKeys.eventItems(eventId || ''),
    queryFn: () => getEventItemsApi(eventId!),
    enabled: Boolean(eventId),
  });
}

export function useUpdateEventItems() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ eventId, body }: { eventId: string; body: { items: any[] } }) =>
      updateEventItemsApi(eventId, body),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: budgetPlanKeys.eventItems(vars.eventId) });
      queryClient.invalidateQueries({ queryKey: budgetPlanKeys.all });
    },
  });
}

export function useUpdateItemSelections() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      eventId,
      originalDate,
      body,
    }: {
      eventId: string;
      originalDate: string;
      body: { items: Array<{ eventItemId: string; isIncluded: boolean }> };
    }) => updateItemSelectionsApi(eventId, originalDate, body),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: budgetPlanKeys.eventItems(vars.eventId) });
      queryClient.invalidateQueries({ queryKey: budgetPlanKeys.eventSessions(vars.eventId) });
    },
  });
}

export function useCreateAnnualPurchase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ versionId, body }: { versionId: string; body: any }) =>
      createAnnualPurchaseApi(versionId, body),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: budgetPlanKeys.version(vars.versionId) });
    },
  });
}

export function useDeleteAnnualPurchase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ versionId, itemId }: { versionId: string; itemId: string }) =>
      deleteAnnualPurchaseApi(itemId),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: budgetPlanKeys.version(vars.versionId) });
    },
  });
}
