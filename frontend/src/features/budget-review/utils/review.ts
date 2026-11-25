import type {
  EventSectionKey,
  PlanQueueStatus,
  ReviewAnnualItem,
  ReviewBudgetItem,
  ReviewComment,
  ReviewDecision,
  ReviewEvent,
  ReviewPlan,
} from '../types';

export const SECTION_KEYS: EventSectionKey[] = ['basic', 'recurrence', 'agenda', 'contributors'];

export const sectionKey = (eventId: string, section: EventSectionKey) => `${eventId}:${section}`;

interface Overrides {
  decisions: Record<string, ReviewDecision>;
  comments: Record<string, ReviewComment[]>;
  planStatus: Record<string, PlanQueueStatus>;
}

/** The plan with the reviewer's decisions and comments applied. */
export function resolvePlan(plan: ReviewPlan, o: Overrides): ReviewPlan {
  const withItem = <T extends ReviewBudgetItem | ReviewAnnualItem>(item: T): T => ({
    ...item,
    decision: o.decisions[item.id] ?? item.decision,
    comments: [...item.comments, ...(o.comments[item.id] ?? [])],
  });

  return {
    ...plan,
    events: plan.events.map((e) => ({
      ...e,
      sections: Object.fromEntries(
        SECTION_KEYS.map((k) => [k, o.decisions[sectionKey(e.id, k)] ?? e.sections[k]]),
      ) as ReviewEvent['sections'],
      folders: e.folders.map((f) => ({ ...f, items: f.items.map(withItem) })),
    })),
    annualPurchases: plan.annualPurchases.map(withItem),
  };
}

export const lineTotal = (i: ReviewBudgetItem) => i.unitPrice * i.quantity * i.sessionsIncluded;
export const annualTotal = (i: ReviewAnnualItem) => i.unitPrice * i.quantity;

const summarize = (decisions: ReviewDecision[]): ReviewDecision =>
  decisions.some((d) => d === 'CHANGE_REQUESTED')
    ? 'CHANGE_REQUESTED'
    : decisions.length > 0 && decisions.every((d) => d === 'APPROVED')
      ? 'APPROVED'
      : 'PENDING';

export function eventStats(e: ReviewEvent) {
  const items = e.folders.flatMap((f) => f.items);
  const sectionDecisions = SECTION_KEYS.map((k) => e.sections[k]);
  return {
    items,
    itemCount: items.length,
    itemsApproved: items.filter((i) => i.decision === 'APPROVED').length,
    itemsChangeRequested: items.filter((i) => i.decision === 'CHANGE_REQUESTED').length,
    sectionsApproved: sectionDecisions.filter((d) => d === 'APPROVED').length,
    infoDecision: summarize(sectionDecisions),
    budgetDecision: summarize(items.map((i) => i.decision)),
    /** The event is approved when every section and every budget item is. */
    decision: summarize([...sectionDecisions, ...items.map((i) => i.decision)]),
    total: items.reduce((sum, i) => sum + lineTotal(i), 0),
  };
}

export function folderStats(items: ReviewBudgetItem[]) {
  return {
    approved: items.filter((i) => i.decision === 'APPROVED').length,
    total: items.length,
    decision: summarize(items.map((i) => i.decision)),
    subtotal: items.reduce((sum, i) => sum + lineTotal(i), 0),
  };
}

export function planStats(plan: ReviewPlan) {
  const events = plan.events.map((e) => ({ event: e, ...eventStats(e) }));
  const eventsApproved = events.filter((e) => e.decision === 'APPROVED').length;
  const annualApproved = plan.annualPurchases.filter((a) => a.decision === 'APPROVED').length;
  const changeRequests =
    events.reduce((n, e) => n + e.itemsChangeRequested + SECTION_KEYS.filter((k) => e.event.sections[k] === 'CHANGE_REQUESTED').length, 0) +
    plan.annualPurchases.filter((a) => a.decision === 'CHANGE_REQUESTED').length;
  const units = plan.events.length + plan.annualPurchases.length;

  return {
    events,
    eventsApproved,
    eventsPending: plan.events.length - eventsApproved,
    annualApproved,
    annualPending: plan.annualPurchases.length - annualApproved,
    /** events count as one unit each, annual purchases one each */
    units,
    unitsApproved: eventsApproved + annualApproved,
    changeRequests,
    eventsTotal: events.reduce((s, e) => s + e.total, 0),
    annualTotal: plan.annualPurchases.reduce((s, a) => s + annualTotal(a), 0),
  };
}

/** Status shown in the queue: an explicit outcome wins, otherwise "in review" once something was decided. */
export function queueStatus(plan: ReviewPlan, o: Overrides): PlanQueueStatus {
  const explicit = o.planStatus[plan.id];
  if (explicit) return explicit;
  if (plan.status !== 'PENDING_REVIEW') return plan.status;
  const touched =
    plan.annualPurchases.some((a) => o.decisions[a.id]) ||
    plan.events.some(
      (e) => SECTION_KEYS.some((k) => o.decisions[sectionKey(e.id, k)]) || e.folders.some((f) => f.items.some((i) => o.decisions[i.id])),
    );
  return touched ? 'IN_REVIEW' : 'PENDING_REVIEW';
}

export const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0);

export const formatVnd = (amount: number) => new Intl.NumberFormat('vi-VN').format(amount);

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
