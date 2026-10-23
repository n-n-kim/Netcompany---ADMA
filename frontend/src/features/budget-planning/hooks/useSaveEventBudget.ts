import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  createEventItemApi,
  createPlannedOccurrenceItemApi,
  deleteEventItemApi,
  deletePlannedOccurrenceItemApi,
  getEventItemsApi,
  getPlannedOccurrenceItemsApi,
  updateEventItemApi,
} from '../api/items.api';
import { eventKeys } from './useBudgetPlanning';

/** One line of the Budget Breakdown screen. */
export interface EventBudgetItemInput {
  /** Server id when the item already exists on the server, any other string for a new line. */
  id: string;
  breakdownId: string;
  /** A vendor of the plan (picked in the Vendors tab list). */
  vendorId?: string | null;
  title: string;
  description?: string | null;
  dependsOnParticipant: boolean;
  quantity: number;
  unitPrice: number;
  sortOrder: number;
  /** Sessions (YYYY-MM-DD) where this item is NOT bought. */
  excludedDates: string[];
}

async function saveEventBudget(eventId: string, items: EventBudgetItemInput[]): Promise<void> {
  // Always diff against the server's current state, not against what the screen last loaded.
  const [serverItems, serverExclusions] = await Promise.all([
    getEventItemsApi(eventId),
    getPlannedOccurrenceItemsApi(eventId),
  ]);

  const kept = new Set(items.map((i) => i.id));
  for (const server of serverItems) {
    if (!kept.has(server.id)) await deleteEventItemApi(server.id); // its exclusions cascade
  }

  const serverIds = new Set(serverItems.map((i) => i.id));
  for (const item of items) {
    const body = {
      breakdownId: item.breakdownId,
      vendorId: item.vendorId ?? null,
      title: item.title,
      description: item.description || null,
      dependsOnParticipant: item.dependsOnParticipant,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      sortOrder: item.sortOrder,
    };

    const existed = serverIds.has(item.id);
    const saved = existed ? await updateEventItemApi(item.id, body) : await createEventItemApi(eventId, body);

    // Exclusions: keep the server rows that are still wanted, drop the rest, add the missing ones.
    const current = serverExclusions.filter((e) => e.eventItemId === saved.id);
    const wanted = new Set(item.excludedDates);
    for (const row of current) {
      if (!wanted.has(row.originalDate)) await deletePlannedOccurrenceItemApi(row.id);
    }
    const have = new Set(current.map((r) => r.originalDate));
    for (const date of wanted) {
      if (!have.has(date)) await createPlannedOccurrenceItemApi(saved.id, date);
    }
  }
}

export function useSaveEventBudget() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ eventId, items }: { eventId: string; items: EventBudgetItemInput[] }) =>
      saveEventBudget(eventId, items),
    // Also refetch after a failure: a half-finished save has changed the server.
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: eventKeys.all });
    },
  });
}
