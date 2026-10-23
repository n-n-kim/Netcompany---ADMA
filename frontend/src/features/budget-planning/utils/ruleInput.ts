import type { RecurrenceRuleInput } from '../api/api.types';

export const DEFAULT_TIMEZONE = 'Asia/Ho_Chi_Minh';

/** What the schedule editor collects (structurally compatible with the page's RecurrenceConfig). */
export interface ScheduleFormValues {
  frequency: 'ONCE' | 'WEEKLY' | 'MONTHLY';
  interval: number;
  /** 0 = Monday … 6 = Sunday */
  byWeekday: Set<number>;
  byMonthDay: string;
  seriesStart: string;
  seriesEnd: string;
  sessionStartTime: string | null;
  durationMinutes: number | null;
}

/** Map the editor values to the body of POST/PATCH /recurrence-rules and POST /recurrence-previews. */
export function buildRuleInput(values: ScheduleFormValues): RecurrenceRuleInput {
  const { frequency } = values;

  const monthDay = values.byMonthDay
    ? Number(values.byMonthDay)
    : Number(values.seriesStart.slice(8, 10)) || 1;

  return {
    frequency,
    interval: Math.max(1, values.interval || 1),
    byWeekday:
      frequency === 'WEEKLY'
        ? Array.from(values.byWeekday)
            .map((d) => d + 1) // 0..6 (Mon..Sun) -> 1..7
            .sort((a, b) => a - b)
        : null,
    byMonthDay: frequency === 'MONTHLY' ? [monthDay] : null,
    seriesStartDate: values.seriesStart,
    // ONCE requires start == end
    seriesEndDate: frequency === 'ONCE' ? values.seriesStart : values.seriesEnd,
    sessionStartTime: values.sessionStartTime || '08:00',
    sessionDurationMinutes: values.durationMinutes || 120,
    timezone: DEFAULT_TIMEZONE,
  };
}
