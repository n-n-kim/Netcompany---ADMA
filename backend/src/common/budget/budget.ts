/**
 * Pure budget math (no DB). Same rule everywhere: summary endpoints, snapshot totals, validation.
 *
 * line total of an item = Σ over its selections whose occurrence is PLANNED / SCHEDULED / COMPLETED
 *   unitPrice × (quantityOverride ?? baseQuantity)
 * baseQuantity = quantity (FIXED) or quantity × event.expectedParticipants (PER_PARTICIPANT)
 */

export type BudgetEvent = { id: string; expectedParticipants: number };
export type BudgetOccurrence = { id: string; eventId: string; occurrenceDate: string; status: string };
export type BudgetItem = {
  id: string;
  eventId: string;
  categoryId: string;
  unitPrice: number;
  quantity: number;
  quantityMode: string;
};
export type BudgetSelection = { itemId: string; occurrenceId: string; quantityOverride: number | null };
export type BudgetAnnual = { id: string; unitPrice: number; quantity: number };

/** Occurrence statuses that cost money. */
export const COUNTED_STATUSES = new Set(['PLANNED', 'SCHEDULED', 'COMPLETED']);

const round = (n: number) => Math.round(n * 100) / 100;

export function baseQuantity(item: BudgetItem, event: BudgetEvent): number {
  return item.quantityMode === 'PER_PARTICIPANT' ? item.quantity * event.expectedParticipants : item.quantity;
}

export type ItemBudget = {
  itemId: string;
  eventId: string;
  categoryId: string;
  sessionCount: number;
  lineTotal: number;
  /** occurrenceId -> amount */
  perOccurrence: Record<string, number>;
};

export function itemBudgets(
  events: BudgetEvent[],
  occurrences: BudgetOccurrence[],
  items: BudgetItem[],
  selections: BudgetSelection[],
): ItemBudget[] {
  const eventById = new Map(events.map((e) => [e.id, e]));
  const occurrenceById = new Map(occurrences.map((o) => [o.id, o]));
  const selectionsByItem = new Map<string, BudgetSelection[]>();
  for (const s of selections) {
    const list = selectionsByItem.get(s.itemId) ?? [];
    list.push(s);
    selectionsByItem.set(s.itemId, list);
  }

  return items.map((item) => {
    const event = eventById.get(item.eventId);
    const perOccurrence: Record<string, number> = {};
    let lineTotal = 0;
    for (const s of selectionsByItem.get(item.id) ?? []) {
      const occurrence = occurrenceById.get(s.occurrenceId);
      if (!event || !occurrence || !COUNTED_STATUSES.has(occurrence.status)) continue;
      const amount = round(item.unitPrice * (s.quantityOverride ?? baseQuantity(item, event)));
      perOccurrence[occurrence.id] = amount;
      lineTotal += amount;
    }
    return {
      itemId: item.id,
      eventId: item.eventId,
      categoryId: item.categoryId,
      sessionCount: Object.keys(perOccurrence).length,
      lineTotal: round(lineTotal),
      perOccurrence,
    };
  });
}

export function annualTotal(items: BudgetAnnual[]): number {
  return round(items.reduce((sum, a) => sum + a.unitPrice * a.quantity, 0));
}

export type PlanBudget = {
  eventsTotal: number;
  annualTotal: number;
  grandTotal: number;
  byEvent: Record<string, number>;
  byCategory: Record<string, number>;
  byItem: Record<string, number>;
};

export function planBudget(
  events: BudgetEvent[],
  occurrences: BudgetOccurrence[],
  items: BudgetItem[],
  selections: BudgetSelection[],
  annual: BudgetAnnual[],
): PlanBudget {
  const lines = itemBudgets(events, occurrences, items, selections);
  const byEvent: Record<string, number> = Object.fromEntries(events.map((e) => [e.id, 0]));
  const byCategory: Record<string, number> = {};
  const byItem: Record<string, number> = {};
  for (const line of lines) {
    byEvent[line.eventId] = round((byEvent[line.eventId] ?? 0) + line.lineTotal);
    byCategory[line.categoryId] = round((byCategory[line.categoryId] ?? 0) + line.lineTotal);
    byItem[line.itemId] = line.lineTotal;
  }
  const eventsTotal = round(lines.reduce((sum, l) => sum + l.lineTotal, 0));
  const annual_ = annualTotal(annual);
  return { eventsTotal, annualTotal: annual_, grandTotal: round(eventsTotal + annual_), byEvent, byCategory, byItem };
}
