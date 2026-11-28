import { type PlanSnapshot, eventVendorIds } from 'src/common/access/plan-data.service';
import { SnapshotChange, diffSnapshots } from 'src/common/access/snapshot-diff';
import { ReviewDecision, ReviewTargetType } from '../enums/review.enum';

/**
 * Pure: what the Chairman has to decide in a submission and how far the review is.
 *
 * Targets = every EVENT, ITEM and ANNUAL_PURCHASE_ITEM of the snapshot.
 * A target's decision:
 *  - CHANGE_REQUESTED if the object or any of its fields has a change request
 *  - otherwise the object-level decision (APPROVED / REJECTED), PENDING if none
 * Unchanged objects get an APPROVED review item carried from the base submission when the
 * submission is created, so the Chairman only reviews what changed.
 */
export type ReviewItemLike = {
  id: string;
  targetType: string;
  targetId: string;
  fieldName: string | null;
  decision: string;
  carriedFromId: string | null;
};

export type ReviewTarget = {
  targetType: 'EVENT' | 'ITEM' | 'ANNUAL_PURCHASE_ITEM';
  targetId: string;
  eventId: string | null;
  label: string;
  change: SnapshotChange['change'] | null;
  changedFields: string[];
  decision: ReviewDecision;
  carried: boolean;
  /** fields with a change request */
  requestedFields: string[];
};

export type ReviewProgress = {
  total: number;
  decided: number;
  approved: number;
  changeRequested: number;
  rejected: number;
  pending: number;
};

export function listTargets(snapshot: PlanSnapshot): Array<Pick<ReviewTarget, 'targetType' | 'targetId' | 'eventId' | 'label'>> {
  return [
    ...snapshot.events.map((e) => ({ targetType: 'EVENT' as const, targetId: e.id, eventId: e.id, label: e.title })),
    ...snapshot.events.flatMap((e) =>
      e.items.map((i) => ({ targetType: 'ITEM' as const, targetId: i.id, eventId: e.id, label: i.name })),
    ),
    ...snapshot.annualPurchases.map((a) => ({
      targetType: 'ANNUAL_PURCHASE_ITEM' as const,
      targetId: a.id,
      eventId: null,
      label: a.name,
    })),
  ];
}

export function reviewState(
  snapshot: PlanSnapshot,
  base: PlanSnapshot | null,
  items: ReviewItemLike[],
): { changes: SnapshotChange[]; targets: ReviewTarget[]; progress: ReviewProgress } {
  const changes = diffSnapshots(base, snapshot);
  const changeOf = new Map(changes.map((c) => [`${c.targetType}:${c.targetId}`, c]));
  const byTarget = new Map<string, ReviewItemLike[]>();
  for (const item of items) {
    const key = `${item.targetType}:${item.targetId}`;
    byTarget.set(key, [...(byTarget.get(key) ?? []), item]);
  }

  const targets: ReviewTarget[] = listTargets(snapshot).map((t) => {
    const key = `${t.targetType}:${t.targetId}`;
    const decisions = byTarget.get(key) ?? [];
    const objectLevel = decisions.find((d) => d.fieldName === null);
    const requestedFields = decisions
      .filter((d) => d.fieldName !== null && d.decision === ReviewDecision.CHANGE_REQUESTED)
      .map((d) => d.fieldName!);
    let decision = (objectLevel?.decision as ReviewDecision) ?? ReviewDecision.PENDING;
    if (requestedFields.length) decision = ReviewDecision.CHANGE_REQUESTED;
    const change = changeOf.get(key);
    return {
      ...t,
      change: change?.change ?? null,
      changedFields: change?.fields ?? [],
      decision,
      carried: Boolean(objectLevel?.carriedFromId),
      requestedFields,
    };
  });

  const count = (d: ReviewDecision) => targets.filter((t) => t.decision === d).length;
  const progress: ReviewProgress = {
    total: targets.length,
    approved: count(ReviewDecision.APPROVED),
    changeRequested: count(ReviewDecision.CHANGE_REQUESTED),
    rejected: count(ReviewDecision.REJECTED),
    pending: count(ReviewDecision.PENDING),
    decided: targets.length - count(ReviewDecision.PENDING),
  };
  return { changes, targets, progress };
}

/** Object-level APPROVED items of the base that can be carried: target exists and did not change. */
export function carriableApprovals(
  snapshot: PlanSnapshot,
  base: PlanSnapshot,
  baseItems: ReviewItemLike[],
): ReviewItemLike[] {
  const changed = new Set(diffSnapshots(base, snapshot).map((c) => `${c.targetType}:${c.targetId}`));
  const targets = new Set(listTargets(snapshot).map((t) => `${t.targetType}:${t.targetId}`));
  return baseItems.filter((item) => {
    const key = `${item.targetType}:${item.targetId}`;
    return (
      item.fieldName === null &&
      item.decision === ReviewDecision.APPROVED &&
      targets.has(key) &&
      !changed.has(key) &&
      // a field-level change request on the base blocks carrying the approval
      !baseItems.some(
        (other) =>
          other.targetType === item.targetType &&
          other.targetId === item.targetId &&
          other.fieldName !== null &&
          other.decision === ReviewDecision.CHANGE_REQUESTED,
      )
    );
  });
}

/**
 * Change request on one record of an event: `agendaItems:<agendaItemId>`, `assignments:<assignmentId>`
 * or `vendors:<vendorId>` (a vendor chosen for the event). Stored as a field of the EVENT target
 * so the round logic (pending / carried / resolved) stays the same.
 */
export const RECORD_FIELD = /^(agendaItems|assignments|vendors):([0-9a-f-]{36})$/i;

export function isRecordFieldOf(snapshot: PlanSnapshot, eventId: string, fieldName: string): boolean {
  const m = RECORD_FIELD.exec(fieldName);
  const event = m && snapshot.events.find((e) => e.id === eventId);
  if (!m || !event) return false;
  const [, kind, id] = m;
  if (kind === 'agendaItems') return event.agendaItems.some((a) => a.id === id);
  if (kind === 'assignments') return event.assignments.some((a) => a.id === id);
  return eventVendorIds(event).includes(id);
}

/** Which fields can carry a field-level change request, per target type. */
export const REVIEWABLE_FIELDS: Record<string, string[]> = {
  [ReviewTargetType.EVENT]: [
    'title',
    'description',
    'location',
    'expectedParticipants',
    'schedule',
    'startDate',
    'endDate',
    'startTime',
    'agendaItems',
    'assignments',
    'vendors',
  ],
  [ReviewTargetType.ITEM]: ['name', 'description', 'categoryId', 'vendorId', 'unitPrice', 'quantityMode', 'quantity', 'selections'],
  [ReviewTargetType.ANNUAL_PURCHASE_ITEM]: ['name', 'description', 'vendorId', 'unitPrice', 'quantity', 'expectedMonth'],
};
