import type { AnnualPurchaseItem as AnnualDto, BudgetPlan, FiscalYear, Occurrence, PlanEvent, RecurrenceRule } from '@/types/planning';
import { daysUntil } from '@/utils/format';
import type { EventBudgetSummary } from '../api/planningApi';
import type { AnnualPurchaseItem, BudgetEvent, EventSession, MonthGroup, PlanStatus, SetupPlan } from '../types';

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SET_POS: Record<number, string> = { 1: '1st', 2: '2nd', 3: '3rd', 4: '4th', [-1]: 'last' };

/** "Weekly (Mon, Wed)", "Every 2 months (2nd Tue)", "Once". */
export function frequencyLabel(frequency: PlanEvent['frequency'], rule: RecurrenceRule | null): string {
  if (frequency === 'ONCE' || !rule) return 'Once';
  const n = rule.interval > 1 ? rule.interval : 0;
  if (frequency === 'WEEKLY') {
    const days = (rule.byWeekdays ?? []).map((d) => WEEKDAY_LABELS[d - 1]).join(', ');
    return `${n ? `Every ${n} weeks` : 'Weekly'}${days ? ` (${days})` : ''}`;
  }
  const on =
    rule.monthlyMode === 'NTH_WEEKDAY' && rule.byWeekday && rule.bySetPos
      ? `${SET_POS[rule.bySetPos]} ${WEEKDAY_LABELS[rule.byWeekday - 1]}`
      : rule.byMonthDay
        ? `day ${rule.byMonthDay}`
        : '';
  return `${n ? `Every ${n} months` : 'Monthly'}${on ? ` (${on})` : ''}`;
}

const hhmm = (t: string | null | undefined) => (t ? t.slice(0, 5) : '—');

const parseDay = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** Dates of a recurring event grouped by month, with the money spent on each date. */
export function buildMonthGroups(
  event: PlanEvent,
  occurrences: Occurrence[],
  summary: EventBudgetSummary | undefined,
  status: PlanStatus,
): MonthGroup[] {
  const groups = new Map<string, MonthGroup>();
  for (const o of [...occurrences].sort((a, b) => a.occurrenceDate.localeCompare(b.occurrenceDate))) {
    const day = parseDay(o.occurrenceDate);
    const key = o.occurrenceDate.slice(0, 7);
    const skipped = o.status === 'EXCLUDED' || o.status === 'CANCELLED';
    const group =
      groups.get(key) ??
      {
        month: day.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }).toUpperCase(),
        sessionsCount: 0,
        label: '',
        monthlyBudget: 0,
        sessions: [],
      };
    const row: EventSession = {
      id: o.id,
      date: day.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: '2-digit', year: 'numeric' }),
      startTime: hhmm(o.startTime ?? event.startTime),
      endTime: hhmm(o.endTime ?? event.endTime),
      budget: skipped ? 0 : summary?.byOccurrence[o.id] ?? 0,
      items: skipped ? 0 : summary?.itemsByOccurrence?.[o.id] ?? 0,
      status,
      skipped,
    };
    group.sessions.push(row);
    if (!skipped) {
      group.sessionsCount += 1;
      group.monthlyBudget += row.budget;
    }
    groups.set(key, group);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, g]) => ({ ...g, label: `${g.sessionsCount} session${g.sessionsCount === 1 ? '' : 's'}` }));
}

export function toBudgetEvent(
  event: PlanEvent,
  occurrences: Occurrence[],
  summary: EventBudgetSummary | undefined,
  status: PlanStatus,
): BudgetEvent {
  const label = frequencyLabel(event.frequency, event.recurrenceRule);
  const planned = occurrences.filter((o) => o.status === 'PLANNED' || o.status === 'SCHEDULED' || o.status === 'COMPLETED');
  const total = summary?.total ?? 0;
  return {
    id: event.id,
    name: event.title,
    frequency: event.frequency,
    frequencyLabel: label,
    dateStart: event.startDate,
    dateEnd: event.endDate,
    status,
    items: summary?.items.length ?? 0,
    summary: {
      type: 'FIXED',
      status,
      frequency: label,
      timeRange: event.startTime ? `${hhmm(event.startTime)} – ${hhmm(event.endTime)}` : 'All day',
      budgetPerSession: planned.length ? Math.round(total / planned.length) : 0,
      annualBudget: total,
      sessionsPerYear: planned.length,
      venue: event.location ? { id: `venue-${event.id}`, name: event.location, address: event.location } : undefined,
      participants: event.expectedParticipants,
    },
    monthGroups: event.frequency === 'ONCE' ? [] : buildMonthGroups(event, occurrences, summary, status),
    approvalState: event.approvalState,
    participants: event.expectedParticipants,
    sessions: [...occurrences]
      .sort((a, b) => a.occurrenceDate.localeCompare(b.occurrenceDate))
      .map((o) => {
        const skipped = o.status === 'EXCLUDED' || o.status === 'CANCELLED';
        return {
          id: o.id,
          date: o.occurrenceDate,
          startTime: hhmm(o.startTime ?? event.startTime),
          endTime: hhmm(o.endTime ?? event.endTime),
          budget: skipped ? 0 : summary?.byOccurrence[o.id] ?? 0,
          items: skipped ? 0 : summary?.itemsByOccurrence?.[o.id] ?? 0,
          skipped,
          extra: o.source === 'MANUAL',
        };
      }),
  };
}

export function toAnnualPurchase(item: AnnualDto, status: PlanStatus): AnnualPurchaseItem {
  return {
    id: item.id,
    name: item.name,
    category: item.unit ? `per ${item.unit}` : 'Annual purchase',
    description: item.description ?? undefined,
    vendorId: item.vendorId ?? undefined,
    quantity: Number(item.quantity),
    unitPrice: Number(item.unitPrice),
    totalPrice: Number(item.quantity) * Number(item.unitPrice),
    status,
  };
}

export function buildSetupPlan(input: {
  plan: BudgetPlan | null;
  fiscalYear: FiscalYear | null;
  events: PlanEvent[];
  occurrences: Occurrence[];
  summaries: Map<string, EventBudgetSummary>;
  annualPurchases: AnnualDto[];
  total: number;
  canEdit: boolean;
  submitBlocker: string | null;
  submitKind: SetupPlan['submitKind'];
}): SetupPlan {
  const status = (input.plan?.status ?? 'DRAFT') as PlanStatus;
  const deadline = input.fiscalYear?.planningDeadlineDate ?? '';
  return {
    id: input.plan?.id ?? '',
    code: input.plan?.code ?? '',
    total: input.total,
    fiscalYear: input.fiscalYear?.year ?? new Date().getFullYear() + 1,
    status,
    deadline,
    daysRemaining: deadline ? Math.max(0, daysUntil(deadline)) : 0,
    events: input.events.map((e) =>
      toBudgetEvent(e, input.occurrences.filter((o) => o.eventId === e.id), input.summaries.get(e.id), status),
    ),
    annualPurchases: input.annualPurchases.map((a) => toAnnualPurchase(a, status)),
    canEdit: input.canEdit,
    submitBlocker: input.submitBlocker,
    submitKind: input.submitKind,
    hasPendingAdjustment: Boolean(input.plan?.hasPendingAdjustment),
    hasSubmittedVersion: Boolean(input.plan?.latestSubmissionId),
  };
}
