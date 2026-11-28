import { z } from 'zod';
import { MonthlyMode, EventFrequency } from '../../enums/event-frequency.enum';

/**
 * Repeat pattern stored in event.recurrence_rule (JSONB).
 * The frequency is event.frequency and the date range is event.start_date .. event.end_date,
 * so neither is repeated here. ONCE events have no rule (null).
 */
export type RecurrenceRule = {
  /** every N weeks / months, 1..12 */
  interval: number;
  /** WEEKLY: ISO weekdays 1=Mon .. 7=Sun */
  byWeekdays?: number[] | null;
  /** MONTHLY */
  monthlyMode?: MonthlyMode | null;
  /** MONTHLY + DAY_OF_MONTH: 1..31 (months without that day are skipped) */
  byMonthDay?: number | null;
  /** MONTHLY + NTH_WEEKDAY: 1..4, -1 = last */
  bySetPos?: number | null;
  /** MONTHLY + NTH_WEEKDAY: 1..7 */
  byWeekday?: number | null;
};

export const weekday = z.number().int().min(1).max(7);

export const recurrenceRuleSchema = z.object({
  interval: z.number().int().min(1).max(12).default(1),
  byWeekdays: z.array(weekday).min(1).max(7).nullish(),
  monthlyMode: z.enum(MonthlyMode).nullish(),
  byMonthDay: z.number().int().min(1).max(31).nullish(),
  bySetPos: z.union([z.literal(-1), z.number().int().min(1).max(4)]).nullish(),
  byWeekday: weekday.nullish(),
});

/** Rule must match the event frequency. Returns error messages (empty = valid). */
export function checkRecurrenceRule(frequency: EventFrequency, rule: RecurrenceRule | null | undefined): string[] {
  if (frequency === EventFrequency.ONCE) {
    return rule ? ['A ONCE event has no recurrence rule'] : [];
  }
  if (!rule) return [`A ${frequency} event requires a recurrence rule`];

  const errors: string[] = [];
  if (frequency === EventFrequency.WEEKLY) {
    if (!rule.byWeekdays?.length) errors.push('WEEKLY rule requires byWeekdays');
    else if (new Set(rule.byWeekdays).size !== rule.byWeekdays.length) {
      errors.push('byWeekdays must not contain duplicates');
    }
  }
  if (frequency === EventFrequency.MONTHLY) {
    if (rule.monthlyMode === MonthlyMode.DAY_OF_MONTH) {
      if (rule.byMonthDay == null) errors.push('DAY_OF_MONTH rule requires byMonthDay');
    } else if (rule.monthlyMode === MonthlyMode.NTH_WEEKDAY) {
      if (rule.bySetPos == null || rule.byWeekday == null) {
        errors.push('NTH_WEEKDAY rule requires bySetPos and byWeekday');
      }
    } else {
      errors.push('MONTHLY rule requires monthlyMode');
    }
  }
  return errors;
}

/** Keep only the fields that matter for the frequency (clean JSON in the DB). */
export function normalizeRecurrenceRule(frequency: EventFrequency, rule: RecurrenceRule): RecurrenceRule {
  if (frequency === EventFrequency.WEEKLY) {
    return { interval: rule.interval, byWeekdays: [...rule.byWeekdays!].sort((a, b) => a - b) };
  }
  return rule.monthlyMode === MonthlyMode.DAY_OF_MONTH
    ? { interval: rule.interval, monthlyMode: rule.monthlyMode, byMonthDay: rule.byMonthDay }
    : { interval: rule.interval, monthlyMode: rule.monthlyMode, bySetPos: rule.bySetPos, byWeekday: rule.byWeekday };
}
