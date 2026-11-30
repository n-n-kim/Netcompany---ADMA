import { http } from '@/lib/axios';
import type {
  AgendaItem,
  AnnualPurchaseItem,
  Assignment,
  EventVendor,
  BudgetPlan,
  ClubMember,
  EventFrequency,
  Item,
  ItemCategory,
  ItemSelection,
  Occurrence,
  Pagination,
  PlanBudget,
  PlanEvent,
  QuantityMode,
  RecurrenceRule,
  SnapshotChange,
  ValidationIssue,
  Vendor,
} from '@/types/planning';
import type { OccurrenceDraft } from '../utils/eventSchedule';

export type Page<T> = { rows: T[]; pagination: Pagination };
const page = <T>(data: Record<string, unknown>, key: string): Page<T> => ({
  rows: data[key] as T[],
  pagination: data.pagination as Pagination,
});

export interface PlanSummary extends PlanBudget {
  budgetPlanId: string;
  approvedTotal: number | null;
  targetBudgetPool: number;
  eventCount: number;
  annualPurchaseCount: number;
}

export interface EventBudgetSummary {
  eventId: string;
  total: number;
  byCategory: Record<string, number>;
  byOccurrence: Record<string, number>;
  itemsByOccurrence: Record<string, number>;
  items: Array<{ itemId: string; categoryId: string; sessionCount: number; lineTotal: number }>;
}

export interface EventInput {
  title: string;
  description?: string | null;
  location?: string | null;
  expectedParticipants: number;
  frequency: EventFrequency;
  recurrenceRule: RecurrenceRule | null;
  startDate: string;
  endDate: string;
  startTime?: string | null;
  endTime?: string | null;
  occurrences?: OccurrenceDraft[];
}

export interface ItemInput {
  categoryId: string;
  vendorId?: string | null;
  code?: string | null;
  name: string;
  description?: string | null;
  unit?: string | null;
  unitPrice: number;
  quantityMode: QuantityMode;
  quantity: number;
  occurrenceIds?: string[];
}

export type VendorInput = Omit<Vendor, 'id' | 'createdById' | 'clubId'>;
export type AnnualInput = Omit<AnnualPurchaseItem, 'id' | 'budgetPlanId' | 'approvalState'>;

const q = (params: Record<string, string | number | undefined>) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== ''));

export const planningApi = {
  // plans
  plans: (params: { fiscalYearId?: string }) =>
    http.get('/budget-plans', { params: q({ ...params, limit: 50 }) }).then((r) => page<BudgetPlan>(r.data.data, 'budgetPlans')),
  plan: (id: string) => http.get(`/budget-plans/${id}`).then((r) => r.data.data.budgetPlan as BudgetPlan),
  summary: (id: string) => http.get(`/budget-plans/${id}/summary`).then((r) => r.data.data.summary as PlanSummary),
  validation: (id: string) =>
    http.get(`/budget-plans/${id}/validation`).then((r) => r.data.data.validation as { valid: boolean; errors: ValidationIssue[] }),
  diff: (id: string, against: 'approved' | 'latest') =>
    http
      .get(`/budget-plans/${id}/diff`, { params: { against } })
      .then((r) => r.data.data.diff as { baseSubmissionId: string | null; changes: SnapshotChange[] }),

  // events
  events: (budgetPlanId: string, p = 1, limit = 10) =>
    http.get('/events', { params: { budgetPlanId, page: p, limit } }).then((r) => page<PlanEvent>(r.data.data, 'events')),
  event: (id: string) => http.get(`/events/${id}`).then((r) => r.data.data.event as PlanEvent),
  createEvent: (budgetPlanId: string, body: EventInput) =>
    http.post('/events', { budgetPlanId, ...body }).then((r) => r.data.data.event as PlanEvent),
  /** owner = { budgetPlanId }, { adhocRequestId }, or { adhoc: true } (new ad-hoc request with the event) */
  createEventFor: (owner: { budgetPlanId: string } | { adhocRequestId: string } | { adhoc: true }, body: EventInput) =>
    http.post('/events', { ...owner, ...body }).then((r) => r.data.data.event as PlanEvent),
  updateEvent: (id: string, body: Partial<EventInput>) => http.patch(`/events/${id}`, body).then((r) => r.data.data.event as PlanEvent),
  deleteEvent: (id: string) => http.delete(`/events/${id}`),
  eventBudget: (id: string) => http.get(`/events/${id}/budget-summary`).then((r) => r.data.data.budgetSummary as EventBudgetSummary),

  occurrences: (eventIds: string[]) =>
    eventIds.length
      ? http.get('/occurrences', { params: { eventId: eventIds.join(','), limit: 500 } }).then((r) => r.data.data.occurrences as Occurrence[])
      : Promise.resolve([] as Occurrence[]),

  // agenda / assignments
  agenda: (eventId: string) => http.get('/agenda-items', { params: { eventId } }).then((r) => r.data.data.agendaItems as AgendaItem[]),
  createAgenda: (body: Omit<AgendaItem, 'id' | 'sortOrder'> & { sortOrder?: number }) =>
    http.post('/agenda-items', body).then((r) => r.data.data.agendaItem as AgendaItem),
  updateAgenda: (id: string, body: Partial<Omit<AgendaItem, 'id' | 'eventId'>>) =>
    http.patch(`/agenda-items/${id}`, body).then((r) => r.data.data.agendaItem as AgendaItem),
  deleteAgenda: (id: string) => http.delete(`/agenda-items/${id}`),

  assignments: (eventId: string) =>
    http.get('/assignments', { params: { eventId } }).then((r) => r.data.data.assignments as Assignment[]),
  createAssignment: (body: Omit<Assignment, 'id'>) => http.post('/assignments', body).then((r) => r.data.data.assignment as Assignment),
  updateAssignment: (id: string, responsibility: string) =>
    http.patch(`/assignments/${id}`, { responsibility }).then((r) => r.data.data.assignment as Assignment),
  deleteAssignment: (id: string) => http.delete(`/assignments/${id}`),
  eventVendors: (eventId: string) =>
    http.get('/event-vendors', { params: { eventId } }).then((r) => r.data.data.eventVendors as EventVendor[]),
  /** Replaces the whole vendor list of the event. */
  setEventVendors: (eventId: string, vendorIds: string[]) =>
    http.put('/event-vendors', { eventId, vendorIds }).then((r) => r.data.data.eventVendors as EventVendor[]),

  members: (clubId: string) =>
    http.get('/users', { params: { clubId, limit: 50 } }).then((r) => r.data.data.userList as ClubMember[]),

  // plan-level lists
  vendors: () =>
    http.get('/vendors', { params: { limit: 200 } }).then((r) => r.data.data.vendors as Vendor[]),
  /** one page of the vendor list (Vendors page), searched on the server */
  vendorPage: (q: string, p: number, limit = 10) =>
    http
      .get('/vendors', { params: { ...(q ? { q } : {}), page: p, limit } })
      .then((r) => ({ rows: r.data.data.vendors as Vendor[], pagination: r.data.data.pagination as Pagination })),
  createVendor: (body: Partial<VendorInput>) =>
    http.post('/vendors', body).then((r) => r.data.data.vendor as Vendor),
  updateVendor: (id: string, body: Partial<VendorInput>) => http.patch(`/vendors/${id}`, body).then((r) => r.data.data.vendor as Vendor),
  deleteVendor: (id: string) => http.delete(`/vendors/${id}`),

  categories: (eventId: string) =>
    http.get('/item-categories', { params: { eventId } }).then((r) => r.data.data.itemCategories as ItemCategory[]),
  createCategory: (eventId: string, name: string) =>
    http.post('/item-categories', { eventId, name }).then((r) => r.data.data.itemCategory as ItemCategory),
  updateCategory: (id: string, name: string) =>
    http.patch(`/item-categories/${id}`, { name }).then((r) => r.data.data.itemCategory as ItemCategory),
  deleteCategory: (id: string) => http.delete(`/item-categories/${id}`),

  annual: (budgetPlanId: string) =>
    http.get('/annual-purchase-items', { params: { budgetPlanId } }).then((r) => r.data.data.annualPurchaseItems as AnnualPurchaseItem[]),
  createAnnual: (budgetPlanId: string, body: AnnualInput) =>
    http.post('/annual-purchase-items', { budgetPlanId, ...body }).then((r) => r.data.data.annualPurchaseItem as AnnualPurchaseItem),
  updateAnnual: (id: string, body: Partial<AnnualInput>) =>
    http.patch(`/annual-purchase-items/${id}`, body).then((r) => r.data.data.annualPurchaseItem as AnnualPurchaseItem),
  deleteAnnual: (id: string) => http.delete(`/annual-purchase-items/${id}`),

  // items
  items: (eventId: string) => http.get('/items', { params: { eventId } }).then((r) => r.data.data.items as Item[]),
  createItem: (eventId: string, body: ItemInput) => http.post('/items', { eventId, ...body }).then((r) => r.data.data.item as Item),
  updateItem: (id: string, body: Partial<ItemInput>) => http.patch(`/items/${id}`, body).then((r) => r.data.data.item as Item),
  deleteItem: (id: string) => http.delete(`/items/${id}`),
  /** "This session only": the item leaves the session, a changed copy takes its place */
  detachItem: (id: string, occurrenceId: string, changes: Partial<ItemInput>) =>
    http.post(`/items/${id}/detach`, { occurrenceId, ...changes }).then((r) => r.data.data.item as Item),
  /** uncheck one session of an item */
  removeSelection: (selectionId: string) => http.delete(`/item-selections/${selectionId}`),
  /** the quantity of one session (null = the item quantity) */
  updateSelection: (selectionId: string, quantityOverride: number | null) =>
    http.patch(`/item-selections/${selectionId}`, { quantityOverride }),
  selections: (itemIds: string[]) =>
    itemIds.length
      ? http.get('/item-selections', { params: { itemId: itemIds.join(',') } }).then((r) => r.data.data.itemSelections as ItemSelection[])
      : Promise.resolve([] as ItemSelection[]),
  replaceSelections: (itemId: string, selections: Array<{ occurrenceId: string; quantityOverride?: number | null }>) =>
    http.put('/item-selections', { itemId, selections }).then((r) => r.data.data.itemSelections as ItemSelection[]),
};

export const planningKeys = {
  all: ['planning'] as const,
  plans: (fiscalYearId?: string) => [...planningKeys.all, 'plans', fiscalYearId] as const,
  plan: (id: string) => [...planningKeys.all, 'plan', id] as const,
  summary: (id: string) => [...planningKeys.all, 'summary', id] as const,
  validation: (id: string) => [...planningKeys.all, 'validation', id] as const,
  diff: (id: string, against: string) => [...planningKeys.all, 'diff', id, against] as const,
  events: (planId: string, p: number) => [...planningKeys.all, 'events', planId, p] as const,
  event: (id: string) => [...planningKeys.all, 'event', id] as const,
  eventBudget: (id: string) => [...planningKeys.all, 'event-budget', id] as const,
  occurrences: (eventIds: string[]) => [...planningKeys.all, 'occurrences', eventIds.join(',')] as const,
  agenda: (eventId: string) => [...planningKeys.all, 'agenda', eventId] as const,
  assignments: (eventId: string) => [...planningKeys.all, 'assignments', eventId] as const,
  eventVendors: (eventId: string) => [...planningKeys.all, 'event-vendors', eventId] as const,
  members: (clubId: string) => [...planningKeys.all, 'members', clubId] as const,
  vendors: () => [...planningKeys.all, 'vendors'] as const,
  vendorPage: (q: string, p: number) => [...planningKeys.all, 'vendors', 'page', q, p] as const,
  categories: (eventId: string) => [...planningKeys.all, 'categories', eventId] as const,
  annual: (planId: string) => [...planningKeys.all, 'annual', planId] as const,
  items: (eventId: string) => [...planningKeys.all, 'items', eventId] as const,
  selections: (itemIds: string[]) => [...planningKeys.all, 'selections', itemIds.join(',')] as const,
};
