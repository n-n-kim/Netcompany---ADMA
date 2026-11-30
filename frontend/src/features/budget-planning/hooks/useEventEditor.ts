import { useMemo } from 'react';
import { useAuthStore } from '@/stores/useAuthStore';
import type { Item, ItemCategory, ItemSelection, QuantityMode } from '@/types/planning';
import { planningApi } from '../api/planningApi';
import {
  useAgenda,
  useAssignments,
  useCategories,
  useClubMembers,
  useEvent,
  useEventVendors,
  useItems,
  useOccurrences,
  usePlanningMutation,
  useSelections,
  useVendors,
} from '../api/usePlanning';
import { useEventOwner } from './useEventOwner';

/**
 * Everything the create / edit event page reads from the server.
 * `eventId` is undefined while creating (until step 1 is saved).
 */
export function useEventEditorData(eventId: string | undefined) {
  const user = useAuthStore((s) => s.user);
  const owner = useEventOwner();
  const event = useEvent(eventId);
  const agenda = useAgenda(eventId);
  const assignments = useAssignments(eventId);
  const eventVendors = useEventVendors(eventId);
  const members = useClubMembers(user?.clubId);
  const eventIds = useMemo(() => (eventId ? [eventId] : []), [eventId]);
  const occurrences = useOccurrences(eventIds);
  const categories = useCategories(eventId);
  const items = useItems(eventId);
  const itemIds = useMemo(() => (items.data ?? []).map((i) => i.id), [items.data]);
  const selections = useSelections(itemIds);
  const vendors = useVendors();

  const loaded =
    !eventId ||
    (event.isSuccess && agenda.isSuccess && assignments.isSuccess && eventVendors.isSuccess && occurrences.isSuccess && (!user?.clubId || members.isSuccess));

  return {
    /** The plan or ad-hoc request the events belong to. */
    owner,
    plan: owner.id ? { id: owner.id } : null,
    fiscalYear: owner.fiscalYear,
    /** The events can be changed now (same rules as the backend). */
    canEdit: owner.canEdit,
    isClubOwner: user?.roleName === 'CLUB_OWNER',
    event: event.data,
    agenda: agenda.data ?? [],
    assignments: assignments.data ?? [],
    /** Vendors chosen for the event (section 5): the items pick among them. */
    eventVendors: eventVendors.data ?? [],
    members: members.data ?? [],
    occurrences: occurrences.data ?? [],
    categories: categories.data ?? [],
    items: items.data ?? [],
    selections: selections.data ?? [],
    vendors: vendors.data ?? [],
    /** Step 1 data is there (edit mode). */
    loaded,
    /** Step 2 data is there. */
    budgetLoaded: !eventId || (categories.isSuccess && items.isSuccess && (itemIds.length === 0 || selections.isSuccess)),
  };
}

/** A budget line as edited on screen. `id` is the server id, or a local `new-…` id. */
export interface BudgetLineDraft {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  vendorId: string | null;
  quantityMode: QuantityMode;
  quantity: number;
  unitPrice: number;
  /** Occurrence ids the item is bought on (planned dates of the event). */
  occurrenceIds: string[];
  /** Units bought on one date instead of the usual quantity (occurrenceId -> units). */
  overrides: Record<string, number>;
}

/** A category as edited on screen. `id` is the server id, or a local `new-…` id until saved. */
export interface CategoryDraft {
  id: string;
  name: string;
  lines: BudgetLineDraft[];
}

const isNew = (id: string) => id.startsWith('new-');

/**
 * Saves the budget step as a diff against the server: categories (created / deleted), then items
 * (created / updated / deleted) and their dates. Deleting a category deletes its items (backend).
 */
export function useSaveEventBudget(eventId: string | undefined) {
  return usePlanningMutation(
    async ({
      groups,
      server,
    }: {
      groups: CategoryDraft[];
      server: { categories: ItemCategory[]; items: Item[]; selections: ItemSelection[] };
    }) => {
      if (!eventId) throw new Error('Save the event information first');

      // categories
      const keptCategories = new Set(groups.filter((g) => !isNew(g.id)).map((g) => g.id));
      for (const c of server.categories) if (!keptCategories.has(c.id)) await planningApi.deleteCategory(c.id);
      // renamed in place
      for (const g of groups) {
        const old = server.categories.find((c) => c.id === g.id);
        if (old && old.name !== g.name.trim()) await planningApi.updateCategory(g.id, g.name.trim());
      }
      const categoryId = new Map<string, string>();
      for (const g of groups) {
        categoryId.set(g.id, isNew(g.id) ? (await planningApi.createCategory(eventId, g.name)).id : g.id);
      }

      // items (those of a deleted category are already gone)
      const lines = groups.flatMap((g) => g.lines.map((l) => ({ ...l, categoryId: categoryId.get(g.id)! })));
      const keptItems = new Set(lines.filter((l) => !isNew(l.id)).map((l) => l.id));
      for (const item of server.items) {
        if (!keptItems.has(item.id) && keptCategories.has(item.categoryId)) await planningApi.deleteItem(item.id);
      }
      for (const l of lines) {
        const body = {
          categoryId: l.categoryId,
          vendorId: l.vendorId,
          name: l.name.trim(),
          description: l.description.trim() || null,
          unitPrice: l.unitPrice,
          quantityMode: l.quantityMode,
          quantity: l.quantity,
        };
        const withOverrides = l.occurrenceIds.map((occurrenceId) => ({ occurrenceId, quantityOverride: l.overrides[occurrenceId] ?? null }));
        const hasOverrides = withOverrides.some((x) => x.quantityOverride !== null);
        if (isNew(l.id)) {
          if (l.occurrenceIds.length === 0) continue; // an item needs at least one date
          const created = await planningApi.createItem(eventId, { ...body, occurrenceIds: l.occurrenceIds });
          if (hasOverrides) await planningApi.replaceSelections(created.id, withOverrides);
          continue;
        }
        const serverRows = server.selections.filter((s) => s.itemId === l.id);
        const overridesChanged =
          serverRows.some((s) => (s.quantityOverride === null ? null : Number(s.quantityOverride)) !== (l.overrides[s.occurrenceId] ?? null)) ||
          (hasOverrides && withOverrides.some((x) => !serverRows.some((s) => s.occurrenceId === x.occurrenceId)));
        const old = server.items.find((i) => i.id === l.id);
        const oldDates = server.selections.filter((s) => s.itemId === l.id).map((s) => s.occurrenceId).sort();
        const datesChanged = oldDates.join(',') !== [...l.occurrenceIds].sort().join(',');
        const changed =
          !old ||
          old.categoryId !== body.categoryId ||
          old.vendorId !== body.vendorId ||
          old.name !== body.name ||
          (old.description ?? null) !== body.description ||
          Number(old.unitPrice) !== body.unitPrice ||
          old.quantityMode !== body.quantityMode ||
          Number(old.quantity) !== body.quantity;
        if (changed || datesChanged) {
          await planningApi.updateItem(l.id, datesChanged ? { ...body, occurrenceIds: l.occurrenceIds } : body);
        }
        // per-date quantities: replace the whole selection list of the item
        if (overridesChanged || (hasOverrides && datesChanged)) await planningApi.replaceSelections(l.id, withOverrides);
      }
    },
  );
}
