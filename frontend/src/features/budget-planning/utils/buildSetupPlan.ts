import type {
  AnnualPurchaseDto,
  BudgetPlanVersionDto,
  EventBudgetSummaryDto,
  EventDto,
  EventSessionDto,
  RecurrenceRuleDto,
} from '../api/api.types';
import type {
  AnnualPurchaseItem,
  BudgetEvent,
  EventFrequency,
  EventSession,
  MonthGroup,
  PlanStatus,
  SetupPlan,
} from '../types';

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function frequencyLabel(rule?: RecurrenceRuleDto): string {
  if (!rule) return 'No schedule yet';
  const every = rule.interval > 1 ? `Every ${rule.interval} ` : '';
  switch (rule.frequency) {
    case 'ONCE':
      return 'Once';
    case 'DAILY':
      return rule.interval > 1 ? `${every}days` : 'Daily';
    case 'WEEKLY': {
      const days = (rule.byWeekday ?? []).map((d) => WEEKDAY_LABELS[d - 1]).filter(Boolean).join(', ');
      return `${rule.interval > 1 ? `${every}weeks` : 'Weekly'}${days ? ` (${days})` : ''}`;
    }
    case 'MONTHLY': {
      const days = (rule.byMonthDay ?? []).join(', ');
      return `${rule.interval > 1 ? `${every}months` : 'Monthly'}${days ? ` (day ${days})` : ''}`;
    }
  }
}

function toUiFrequency(rule?: RecurrenceRuleDto): EventFrequency {
  if (!rule) return 'CUSTOM';
  return rule.frequency;
}

const hhmm = (time: string) => time.slice(0, 5);

/** End time of a session given its start (HH:mm[:ss]) and duration, wrapping past midnight. */
function endTime(start: string, minutes: number): string {
  const [h, m] = start.split(':').map(Number);
  const total = (h * 60 + m + minutes) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/** Sessions of a recurring event, grouped by month (in the rule's timezone). */
export function buildMonthGroups(
  sessions: EventSessionDto[],
  timeZone: string,
  summary: EventBudgetSummaryDto | undefined,
  status: PlanStatus,
): MonthGroup[] {
  const time = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hour12: false });
  const day = new Intl.DateTimeFormat('en-US', { timeZone, month: 'short', day: '2-digit', year: 'numeric' });
  const monthKey = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit' });
  const monthLabel = new Intl.DateTimeFormat('en-US', { timeZone, month: 'long', year: 'numeric' });
  const money = new Map((summary?.sessions ?? []).map((s) => [s.originalDate, s]));

  const groups = new Map<string, MonthGroup>();
  for (const s of [...sessions].sort((a, b) => a.startAt.localeCompare(b.startAt))) {
    const start = new Date(s.startAt);
    const key = monthKey.format(start); // YYYY-MM
    const skipped = s.status === 'SKIPPED';
    const cost = money.get(s.originalDate);

    const group =
      groups.get(key) ??
      { month: monthLabel.format(start).toUpperCase(), sessionsCount: 0, label: '', monthlyBudget: 0, sessions: [] };
    const row: EventSession = {
      id: `${s.originalDate}`,
      date: day.format(start),
      startTime: time.format(start),
      endTime: time.format(new Date(s.endAt)),
      budget: skipped ? 0 : cost?.total ?? 0,
      items: skipped ? 0 : cost?.itemCount ?? 0,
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
  event: EventDto,
  rule: RecurrenceRuleDto | undefined,
  status: PlanStatus,
  summary?: EventBudgetSummaryDto,
  sessions: EventSessionDto[] = [],
): BudgetEvent {
  const label = frequencyLabel(rule);
  const eventTotal = summary?.eventTotal ?? 0;
  const sessionCount = summary?.sessionCount ?? rule?.occurrenceCount ?? 0;
  return {
    id: event.id,
    name: event.title,
    category: 'Club Activities',
    frequency: toUiFrequency(rule),
    frequencyLabel: label,
    dateStart: rule?.seriesStartDate ?? '—',
    dateEnd: rule?.seriesEndDate ?? '—',
    status,
    items: summary?.itemCount ?? 0,
    summary: {
      type: 'FIXED',
      status,
      frequency: label,
      timeRange: rule
        ? `${hhmm(rule.sessionStartTime)} – ${endTime(rule.sessionStartTime, rule.sessionDurationMinutes)}`
        : '—',
      budgetPerSession: summary?.subtotalPerSessionDefault ?? 0,
      annualBudget: eventTotal,
      sessionsPerYear: sessionCount,
      venue: { id: `venue-${event.id}`, name: event.location, address: event.location },
      participants: event.expectedParticipants,
    },
    // A one-off event has a single session; month groups only make sense for repeating ones.
    monthGroups:
      rule && rule.frequency !== 'ONCE' ? buildMonthGroups(sessions, rule.timezone, summary, status) : [],
  };
}

export function toAnnualPurchase(item: AnnualPurchaseDto, status: PlanStatus): AnnualPurchaseItem {
  return {
    id: item.id,
    name: item.name,
    category: 'Annual purchase',
    description: item.description ?? undefined,
    vendorId: item.vendorId ?? undefined,
    quantity: Number(item.quantity),
    unitPrice: Number(item.unitPrice),
    totalPrice: Number(item.totalAmount),
    status,
  };
}

export function daysUntil(isoDate: string | undefined): number {
  if (!isoDate) return 0;
  const ms = new Date(isoDate).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / 86_400_000));
}

export function buildSetupPlan(input: {
  planId: string;
  year: number | undefined;
  deadline: string | undefined;
  version: BudgetPlanVersionDto | undefined;
  events: EventDto[];
  rules: RecurrenceRuleDto[];
  annualPurchases: AnnualPurchaseDto[];
  summaries: EventBudgetSummaryDto[];
  /** Sessions of every event (from GET /events/:id/sessions), by event id. */
  sessionsByEvent: Map<string, EventSessionDto[]>;
  fiscalYearStatus?: 'DRAFT' | 'PUBLISHED';
  hasSubmittedVersion?: boolean;
}): SetupPlan {
  const status = (input.version?.status ?? 'DRAFT') as PlanStatus;
  const ruleByEvent = new Map(input.rules.map((r) => [r.eventId, r]));
  const summaryByEvent = new Map(input.summaries.map((m) => [m.eventId, m]));

  return {
    id: input.planId,
    fiscalYear: input.year ?? new Date().getFullYear(),
    status,
    deadline: input.deadline ?? '',
    daysRemaining: daysUntil(input.deadline),
    events: input.events.map((e) => toBudgetEvent(e, ruleByEvent.get(e.id), status, summaryByEvent.get(e.id), input.sessionsByEvent.get(e.id))),
    annualPurchases: input.annualPurchases.map((a) => toAnnualPurchase(a, status)),
    submittedTo: 'Student Affairs Office',
    fiscalYearStatus: input.fiscalYearStatus,
    hasSubmittedVersion: input.hasSubmittedVersion,
  };
}
