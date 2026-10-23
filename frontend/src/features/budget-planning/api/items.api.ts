import { http } from '@/lib/axios';
import type {
  EventBudgetSummaryDto,
  EventItemDto,
  ItemBreakdownDto,
  Pagination,
  PlannedOccurrenceItemDto,
} from './api.types';

interface ListBody<K extends string, T> {
  data: { [P in K]: T[] } & { pagination: Pagination };
}

const MAX_LIMIT = 200;

// ─── Item breakdowns (seeded reference data) ──────────────────────────────────

export async function getItemBreakdownsApi(type?: 'EVENT' | 'ANNUAL_PURCHASE'): Promise<ItemBreakdownDto[]> {
  const { data } = await http.get<ListBody<'itemBreakdowns', ItemBreakdownDto>>('/item-breakdowns', {
    params: { type, isActive: true, limit: MAX_LIMIT },
  });
  return data.data.itemBreakdowns;
}

/** A club owner adds a category by name; it joins the shared list. 409 when the name already exists. */
export async function createItemBreakdownApi(name: string): Promise<ItemBreakdownDto> {
  const { data } = await http.post<{ data: { itemBreakdown: ItemBreakdownDto } }>('/item-breakdowns', {
    name,
    type: 'EVENT',
  });
  return data.data.itemBreakdown;
}

// ─── Event items (what is bought in each session of an event) ─────────────────

export interface EventItemInput {
  breakdownId: string;
  vendorId?: string | null;
  title: string;
  description?: string | null;
  dependsOnParticipant: boolean;
  /** Ignored by the server when dependsOnParticipant is true (it uses expectedParticipants). */
  quantity?: number;
  unitPrice: number;
  sortOrder?: number;
}

export async function getEventItemsApi(eventId: string): Promise<EventItemDto[]> {
  const { data } = await http.get<ListBody<'eventItems', EventItemDto>>('/event-items', {
    params: { eventId, limit: MAX_LIMIT },
  });
  return data.data.eventItems;
}

export async function createEventItemApi(eventId: string, body: EventItemInput): Promise<EventItemDto> {
  const { data } = await http.post<{ data: { eventItem: EventItemDto } }>('/event-items', { eventId, ...body });
  return data.data.eventItem;
}

export async function updateEventItemApi(id: string, body: Partial<EventItemInput>): Promise<EventItemDto> {
  const { data } = await http.patch<{ data: { eventItem: EventItemDto } }>(`/event-items/${id}`, body);
  return data.data.eventItem;
}

export async function deleteEventItemApi(id: string): Promise<void> {
  await http.delete(`/event-items/${id}`);
}

// ─── Per-session exclusions ───────────────────────────────────────────────────

export async function getPlannedOccurrenceItemsApi(eventId: string): Promise<PlannedOccurrenceItemDto[]> {
  const { data } = await http.get<ListBody<'plannedOccurrenceItems', PlannedOccurrenceItemDto>>(
    '/planned-occurrence-items',
    { params: { eventId, limit: MAX_LIMIT } },
  );
  return data.data.plannedOccurrenceItems;
}

/** Exclude an item from one session. */
export async function createPlannedOccurrenceItemApi(
  eventItemId: string,
  originalDate: string,
): Promise<PlannedOccurrenceItemDto> {
  const { data } = await http.post<{ data: { plannedOccurrenceItem: PlannedOccurrenceItemDto } }>(
    '/planned-occurrence-items',
    { eventItemId, originalDate },
  );
  return data.data.plannedOccurrenceItem;
}

/** Include the item in that session again. */
export async function deletePlannedOccurrenceItemApi(id: string): Promise<void> {
  await http.delete(`/planned-occurrence-items/${id}`);
}

// ─── Money ────────────────────────────────────────────────────────────────────

export async function getEventBudgetSummaryApi(eventId: string): Promise<EventBudgetSummaryDto> {
  const { data } = await http.get<{ data: { budgetSummary: EventBudgetSummaryDto } }>(
    `/events/${eventId}/budget-summary`,
  );
  return data.data.budgetSummary;
}
