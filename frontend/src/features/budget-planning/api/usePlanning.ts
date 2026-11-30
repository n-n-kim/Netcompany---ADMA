import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { planningApi, planningKeys } from './planningApi';

/* useQuery / useMutation only. Every mutation refreshes the planning data (cheap, always right). */

export const usePlans = (fiscalYearId?: string, enabled = true) =>
  useQuery({ queryKey: planningKeys.plans(fiscalYearId), queryFn: () => planningApi.plans({ fiscalYearId }), enabled: enabled && Boolean(fiscalYearId) });

export const usePlan = (id?: string) =>
  useQuery({ queryKey: planningKeys.plan(id ?? ''), queryFn: () => planningApi.plan(id!), enabled: Boolean(id) });

export const usePlanSummary = (id?: string) =>
  useQuery({ queryKey: planningKeys.summary(id ?? ''), queryFn: () => planningApi.summary(id!), enabled: Boolean(id) });

export const usePlanValidation = (id?: string, enabled = true) =>
  useQuery({ queryKey: planningKeys.validation(id ?? ''), queryFn: () => planningApi.validation(id!), enabled: enabled && Boolean(id) });

export const usePlanDiff = (id: string | undefined, against: 'approved' | 'latest', enabled = true) =>
  useQuery({ queryKey: planningKeys.diff(id ?? '', against), queryFn: () => planningApi.diff(id!, against), enabled: enabled && Boolean(id) });

export const useEvents = (planId: string | undefined, page: number) =>
  useQuery({
    queryKey: planningKeys.events(planId ?? '', page),
    queryFn: () => planningApi.events(planId!, page),
    enabled: Boolean(planId),
    placeholderData: keepPreviousData,
  });

export const useEvent = (id?: string) =>
  useQuery({ queryKey: planningKeys.event(id ?? ''), queryFn: () => planningApi.event(id!), enabled: Boolean(id) });

export const useEventBudget = (id?: string) =>
  useQuery({ queryKey: planningKeys.eventBudget(id ?? ''), queryFn: () => planningApi.eventBudget(id!), enabled: Boolean(id) });

export const useOccurrences = (eventIds: string[]) =>
  useQuery({ queryKey: planningKeys.occurrences(eventIds), queryFn: () => planningApi.occurrences(eventIds), enabled: eventIds.length > 0 });

export const useAgenda = (eventId?: string) =>
  useQuery({ queryKey: planningKeys.agenda(eventId ?? ''), queryFn: () => planningApi.agenda(eventId!), enabled: Boolean(eventId) });

export const useAssignments = (eventId?: string) =>
  useQuery({ queryKey: planningKeys.assignments(eventId ?? ''), queryFn: () => planningApi.assignments(eventId!), enabled: Boolean(eventId) });
export const useEventVendors = (eventId?: string) =>
  useQuery({ queryKey: planningKeys.eventVendors(eventId ?? ''), queryFn: () => planningApi.eventVendors(eventId!), enabled: Boolean(eventId) });

export const useClubMembers = (clubId?: string | null) =>
  useQuery({ queryKey: planningKeys.members(clubId ?? ''), queryFn: () => planningApi.members(clubId!), enabled: Boolean(clubId), staleTime: 300_000 });

/** The vendors of the whole system (shared by every plan). */
export const useVendors = () => useQuery({ queryKey: planningKeys.vendors(), queryFn: planningApi.vendors, staleTime: 60_000 });

/** Vendors page: searched and paged on the server. */
export const useVendorPage = (q: string, p: number) =>
  useQuery({ queryKey: planningKeys.vendorPage(q, p), queryFn: () => planningApi.vendorPage(q, p), placeholderData: keepPreviousData });

export const useCategories = (eventId?: string) =>
  useQuery({ queryKey: planningKeys.categories(eventId ?? ''), queryFn: () => planningApi.categories(eventId!), enabled: Boolean(eventId) });

export const useAnnual = (planId?: string) =>
  useQuery({ queryKey: planningKeys.annual(planId ?? ''), queryFn: () => planningApi.annual(planId!), enabled: Boolean(planId) });

export const useItems = (eventId?: string) =>
  useQuery({ queryKey: planningKeys.items(eventId ?? ''), queryFn: () => planningApi.items(eventId!), enabled: Boolean(eventId) });

export const useSelections = (itemIds: string[]) =>
  useQuery({ queryKey: planningKeys.selections(itemIds), queryFn: () => planningApi.selections(itemIds), enabled: itemIds.length > 0 });

/** Generic mutation that refreshes every planning query afterwards. */
export function usePlanningMutation<TArgs, TResult>(fn: (args: TArgs) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: planningKeys.all }),
  });
}
