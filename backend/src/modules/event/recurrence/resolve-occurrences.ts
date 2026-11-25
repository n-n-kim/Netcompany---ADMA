/**
 * Pure function: the occurrence list to save for an event.
 * The frontend generates the dates from the rule and keeps them in state; the server never
 * trusts that list, it re-checks it against the dates the rule gives.
 */
import { EventFrequency } from '../enums/event-frequency.enum';
import { OccurrenceSource, OccurrenceStatus } from '../../occurrence/enums/occurrence.enum';

export type OccurrenceDraft = {
  occurrenceDate: string;
  source: OccurrenceSource;
  status: OccurrenceStatus.PLANNED | OccurrenceStatus.EXCLUDED;
  startTime?: string | null;
  endTime?: string | null;
  note?: string | null;
};

type Schedule = { frequency: EventFrequency; startDate: string; endDate: string };

/** Without a list from the client: ONCE -> the start date, recurring -> every rule date. */
export function defaultOccurrences(schedule: Schedule, ruleDates: string[]): OccurrenceDraft[] {
  if (schedule.frequency === EventFrequency.ONCE) {
    return [{ occurrenceDate: schedule.startDate, source: OccurrenceSource.MANUAL, status: OccurrenceStatus.PLANNED }];
  }
  return ruleDates.map((occurrenceDate) => ({
    occurrenceDate,
    source: OccurrenceSource.RULE,
    status: OccurrenceStatus.PLANNED,
  }));
}

/**
 * Schedule changed but the client sent no list: regenerate and keep what the user did
 * (an EXCLUDED rule date stays excluded, a MANUAL date stays while inside the range).
 */
export function mergeWithExisting(
  schedule: Schedule,
  ruleDates: string[],
  existing: OccurrenceDraft[],
): OccurrenceDraft[] {
  const generated = defaultOccurrences(schedule, ruleDates);
  if (schedule.frequency === EventFrequency.ONCE) return generated;

  const byDate = new Map(existing.map((o) => [o.occurrenceDate, o]));
  const result = generated.map((o) => {
    const old = byDate.get(o.occurrenceDate);
    return old ? { ...o, status: old.status, startTime: old.startTime, endTime: old.endTime, note: old.note } : o;
  });
  const ruleSet = new Set(ruleDates);
  for (const o of existing) {
    const inRange = o.occurrenceDate >= schedule.startDate && o.occurrenceDate <= schedule.endDate;
    if (o.source === OccurrenceSource.MANUAL && inRange && !ruleSet.has(o.occurrenceDate)) {
      result.push({ ...o, status: OccurrenceStatus.PLANNED });
    }
  }
  return result.sort((a, b) => a.occurrenceDate.localeCompare(b.occurrenceDate));
}

/** Checks a client list. Returns error messages (empty = valid). */
export function checkOccurrences(schedule: Schedule, ruleDates: string[], list: OccurrenceDraft[]): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const o of list) {
    if (seen.has(o.occurrenceDate)) errors.push(`Duplicate date ${o.occurrenceDate}`);
    seen.add(o.occurrenceDate);
    if (o.occurrenceDate < schedule.startDate || o.occurrenceDate > schedule.endDate) {
      errors.push(`${o.occurrenceDate} is outside the event dates`);
    }
    if (o.status === OccurrenceStatus.EXCLUDED && o.source !== OccurrenceSource.RULE) {
      errors.push(`${o.occurrenceDate}: only a rule date can be excluded (remove a manual date instead)`);
    }
    if (o.startTime && o.endTime && o.endTime <= o.startTime) {
      errors.push(`${o.occurrenceDate}: endTime must be after startTime`);
    }
  }

  if (schedule.frequency === EventFrequency.ONCE) {
    const only = list[0];
    if (
      list.length !== 1 ||
      only.source !== OccurrenceSource.MANUAL ||
      only.status !== OccurrenceStatus.PLANNED ||
      only.occurrenceDate !== schedule.startDate
    ) {
      errors.push('A ONCE event has exactly one MANUAL date equal to startDate');
    }
    return errors;
  }

  // Recurring: the RULE dates must be exactly the dates the rule gives.
  const ruleSet = new Set(ruleDates);
  const sentRule = new Set(list.filter((o) => o.source === OccurrenceSource.RULE).map((o) => o.occurrenceDate));
  const missing = ruleDates.filter((d) => !sentRule.has(d));
  const extra = [...sentRule].filter((d) => !ruleSet.has(d));
  if (missing.length) errors.push(`Rule dates missing: ${missing.join(', ')} (exclude them instead of removing)`);
  if (extra.length) errors.push(`Not produced by the rule: ${extra.join(', ')} (send them as MANUAL)`);
  for (const o of list) {
    if (o.source === OccurrenceSource.MANUAL && ruleSet.has(o.occurrenceDate)) {
      errors.push(`${o.occurrenceDate} is already a rule date`);
    }
  }
  if (!list.some((o) => o.status === OccurrenceStatus.PLANNED)) errors.push('At least one date must be planned');
  return errors;
}
