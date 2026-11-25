import { generateDates, type EventFrequency, type RecurrenceRule } from './generateDates';

/**
 * Schedule step state: the rule and the dates live in the frontend until the event is saved.
 * The list is sent as `occurrences` in POST /events and PATCH /events/:id.
 */

export type OccurrenceSource = 'RULE' | 'MANUAL';
export type PlanningOccurrenceStatus = 'PLANNED' | 'EXCLUDED';

export interface OccurrenceDraft {
  occurrenceDate: string;
  source: OccurrenceSource;
  status: PlanningOccurrenceStatus;
  startTime?: string | null;
  endTime?: string | null;
  note?: string | null;
}

export interface EventSchedule {
  frequency: EventFrequency;
  recurrenceRule: RecurrenceRule | null;
  startDate: string;
  endDate: string;
}

/** Step A is done: a recurring event needs a rule that gives at least one date. ONCE needs no rule. */
export function isRuleReady(schedule: EventSchedule): boolean {
  if (schedule.frequency === 'ONCE') return Boolean(schedule.startDate);
  return Boolean(schedule.recurrenceRule) && ruleDatesOf(schedule).length > 0;
}

export function ruleDatesOf(schedule: EventSchedule): string[] {
  return generateDates(schedule.frequency, schedule.recurrenceRule, schedule.startDate, schedule.endDate);
}

/**
 * Re-generate the list after the rule / range / frequency changed, keeping what the user did:
 * an EXCLUDED rule date stays excluded, a MANUAL date stays while inside the range.
 * Same behaviour as the server when no list is sent.
 */
export function regenerateOccurrences(schedule: EventSchedule, previous: OccurrenceDraft[]): OccurrenceDraft[] {
  const ruleDates = ruleDatesOf(schedule);
  if (schedule.frequency === 'ONCE') {
    return schedule.startDate ? [{ occurrenceDate: schedule.startDate, source: 'MANUAL', status: 'PLANNED' }] : [];
  }
  const byDate = new Map(previous.map((o) => [o.occurrenceDate, o]));
  const ruleSet = new Set(ruleDates);
  const result: OccurrenceDraft[] = ruleDates.map((occurrenceDate) => {
    const old = byDate.get(occurrenceDate);
    return { ...old, occurrenceDate, source: 'RULE', status: old?.status ?? 'PLANNED' };
  });
  for (const o of previous) {
    const inRange = o.occurrenceDate >= schedule.startDate && o.occurrenceDate <= schedule.endDate;
    if (o.source === 'MANUAL' && inRange && !ruleSet.has(o.occurrenceDate)) result.push({ ...o, status: 'PLANNED' });
  }
  return sortByDate(result);
}

/**
 * Step B, click on a calendar day:
 * empty day -> add MANUAL; rule day -> PLANNED <-> EXCLUDED; manual day -> remove.
 * Days outside the event range are ignored.
 */
export function toggleOccurrence(schedule: EventSchedule, list: OccurrenceDraft[], date: string): OccurrenceDraft[] {
  if (schedule.frequency === 'ONCE') return list;
  if (date < schedule.startDate || date > schedule.endDate) return list;
  const current = list.find((o) => o.occurrenceDate === date);
  if (!current) return sortByDate([...list, { occurrenceDate: date, source: 'MANUAL', status: 'PLANNED' }]);
  if (current.source === 'MANUAL') return list.filter((o) => o.occurrenceDate !== date);
  return list.map((o) =>
    o.occurrenceDate === date ? { ...o, status: o.status === 'EXCLUDED' ? 'PLANNED' : 'EXCLUDED' } : o,
  );
}

/** Dates that will really happen (for counts, the budget step, calendar dots). */
export function plannedDates(list: OccurrenceDraft[]): string[] {
  return list.filter((o) => o.status === 'PLANNED').map((o) => o.occurrenceDate);
}

function sortByDate(list: OccurrenceDraft[]): OccurrenceDraft[] {
  return [...list].sort((a, b) => a.occurrenceDate.localeCompare(b.occurrenceDate));
}
