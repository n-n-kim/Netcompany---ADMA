import { eventVendorIds, type PlanSnapshot } from './plan-data.service';

/**
 * Pure diff of two plan snapshots, by row id (ids never change).
 * Reviewable objects: EVENT (incl. its dates, agenda, contributors), ITEM (incl. its dates),
 * ANNUAL_PURCHASE_ITEM, VENDOR.
 */
export type DiffTargetType = 'EVENT' | 'ITEM' | 'ANNUAL_PURCHASE_ITEM' | 'VENDOR';

export type SnapshotChange = {
  targetType: DiffTargetType;
  targetId: string;
  /** event of an ITEM, for grouping on the UI */
  eventId: string | null;
  label: string;
  change: 'ADDED' | 'REMOVED' | 'MODIFIED';
  /** changed fields (MODIFIED only) */
  fields: string[];
};

export const EVENT_FIELDS = [
  'title',
  'description',
  'location',
  'expectedParticipants',
  'frequency',
  'recurrenceRule',
  'startDate',
  'endDate',
  'startTime',
  'endTime',
  'timezone',
] as const;
export const ITEM_FIELDS = [
  'categoryId',
  'vendorId',
  'code',
  'name',
  'description',
  'unit',
  'unitPrice',
  'quantityMode',
  'quantity',
] as const;
export const ANNUAL_FIELDS = [
  'vendorId',
  'code',
  'name',
  'description',
  'unit',
  'unitPrice',
  'quantity',
  'expectedMonth',
] as const;
export const VENDOR_FIELDS = ['name', 'contactName', 'phone', 'email', 'note'] as const;

type SnapshotEvent = PlanSnapshot['events'][number];
type SnapshotItem = SnapshotEvent['items'][number];

const same = (a: unknown, b: unknown) => JSON.stringify(normalize(a)) === JSON.stringify(normalize(b));

function normalize(value: unknown): unknown {
  if (typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value)) return Number(value);
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [k, normalize(v)]),
    );
  }
  return value ?? null;
}

const scheduleOf = (e: SnapshotEvent) =>
  e.occurrences.map((o) => [o.occurrenceDate, o.source, o.status, o.startTime, o.endTime]).sort();
const agendaOf = (e: SnapshotEvent) => e.agendaItems.map((a) => [a.sortOrder, a.title, a.startTime, a.endTime, a.description]);
const assignmentsOf = (e: SnapshotEvent) => e.assignments.map((a) => [a.userId, a.responsibility]).sort();

function selectionsOf(item: SnapshotItem, event: SnapshotEvent): unknown[] {
  const dateById = new Map(event.occurrences.map((o) => [o.id, o.occurrenceDate]));
  return item.selections.map((s) => [dateById.get(s.occurrenceId) ?? s.occurrenceId, s.quantityOverride]).sort();
}

export function eventChangedFields(before: SnapshotEvent, after: SnapshotEvent): string[] {
  const fields: string[] = EVENT_FIELDS.filter((f) => !same(before[f], after[f]));
  if (!same(scheduleOf(before), scheduleOf(after))) fields.push('occurrences');
  if (!same(agendaOf(before), agendaOf(after))) fields.push('agendaItems');
  if (!same(assignmentsOf(before), assignmentsOf(after))) fields.push('assignments');
  if (!same([...eventVendorIds(before)].sort(), [...eventVendorIds(after)].sort())) fields.push('vendors');
  return fields;
}

export function itemChangedFields(
  before: SnapshotItem,
  beforeEvent: SnapshotEvent,
  after: SnapshotItem,
  afterEvent: SnapshotEvent,
): string[] {
  const fields: string[] = ITEM_FIELDS.filter((f) => !same(before[f], after[f]));
  if (!same(selectionsOf(before, beforeEvent), selectionsOf(after, afterEvent))) fields.push('selections');
  return fields;
}

function compare<T extends { id: string }>(
  base: T[],
  next: T[],
  targetType: DiffTargetType,
  label: (row: T) => string,
  changedFields: (before: T, after: T) => string[],
  eventId: (row: T) => string | null = () => null,
): SnapshotChange[] {
  const baseById = new Map(base.map((r) => [r.id, r]));
  const nextIds = new Set(next.map((r) => r.id));
  const changes: SnapshotChange[] = [];
  for (const row of next) {
    const before = baseById.get(row.id);
    if (!before) {
      changes.push({ targetType, targetId: row.id, eventId: eventId(row), label: label(row), change: 'ADDED', fields: [] });
      continue;
    }
    const fields = changedFields(before, row);
    if (fields.length) {
      changes.push({ targetType, targetId: row.id, eventId: eventId(row), label: label(row), change: 'MODIFIED', fields });
    }
  }
  for (const row of base) {
    if (!nextIds.has(row.id)) {
      changes.push({ targetType, targetId: row.id, eventId: eventId(row), label: label(row), change: 'REMOVED', fields: [] });
    }
  }
  return changes;
}

/** `base` null = everything is new (first submission). */
export function diffSnapshots(base: PlanSnapshot | null, next: PlanSnapshot): SnapshotChange[] {
  const b: Pick<PlanSnapshot, 'events' | 'annualPurchases' | 'vendors'> = base ?? { events: [], annualPurchases: [], vendors: [] };
  const eventOf = (snapshot: typeof b) => {
    const map = new Map<string, SnapshotEvent>();
    for (const e of snapshot.events) for (const i of e.items) map.set(i.id, e);
    return map;
  };
  const baseEventOfItem = eventOf(b);
  const nextEventOfItem = eventOf(next);
  const allItems = (snapshot: typeof b) => snapshot.events.flatMap((e) => e.items);

  return [
    ...compare(b.events, next.events, 'EVENT', (e) => e.title, eventChangedFields),
    ...compare(
      allItems(b),
      allItems(next),
      'ITEM',
      (i) => i.name,
      (before, after) => itemChangedFields(before, baseEventOfItem.get(before.id)!, after, nextEventOfItem.get(after.id)!),
      (i) => i.eventId,
    ),
    ...compare(b.annualPurchases, next.annualPurchases, 'ANNUAL_PURCHASE_ITEM', (a) => a.name, (x, y) =>
      ANNUAL_FIELDS.filter((f) => !same(x[f], y[f])),
    ),
    ...compare(b.vendors, next.vendors, 'VENDOR', (v) => v.name, (x, y) => VENDOR_FIELDS.filter((f) => !same(x[f], y[f]))),
  ];
}
