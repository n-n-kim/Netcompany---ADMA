import type { EventSectionKey, ReviewAnnualItem, ReviewBudgetItem, ReviewDecision, ReviewEvent, ReviewPlan } from '../types';

export const SECTION_KEYS: EventSectionKey[] = ['basic', 'recurrence', 'agenda', 'contributors', 'vendors'];

/** Event fields the Chairman can request a change on, by section (backend REVIEWABLE_FIELDS.EVENT). */
export const SECTION_FIELDS: Record<EventSectionKey, readonly string[]> = {
  basic: ['title', 'description', 'location', 'expectedParticipants'],
  recurrence: ['schedule', 'startDate', 'endDate', 'startTime'],
  // record fields: agendaItems:<id>, assignments:<id>, vendors:<id>
  agenda: ['agendaItems'],
  contributors: ['assignments'],
  vendors: ['vendors'],
};

/** The request is about this section (a field of it, or one of its records). */
export const inSection = (section: EventSectionKey, field: string | null) =>
  field !== null && SECTION_FIELDS[section].some((f) => field === f || field.startsWith(`${f}:`));

export const sectionKey = (eventId: string, section: EventSectionKey) => `${eventId}:${section}`;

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

export const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0);

export const formatVnd = (amount: number) => new Intl.NumberFormat('vi-VN').format(amount);

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Review screens of an ad-hoc request live under /adhoc-review, a plan's under /approval-queue. */
export const reviewBase = (plan: { adhoc?: boolean }) => (plan.adhoc ? '/adhoc-review' : '/approval-queue');
export const queueLabel = (plan: { adhoc?: boolean }) => (plan.adhoc ? 'Ad-hoc Plan Review' : 'Approval Queue');
