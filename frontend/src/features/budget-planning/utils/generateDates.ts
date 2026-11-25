/**
 * Dates ('YYYY-MM-DD') of an event from its frequency + recurrence rule + date range.
 *
 * KEEP IN SYNC with backend/src/modules/event/recurrence/generate-dates.ts:
 * the server re-generates the dates with the same algorithm and rejects a list that differs.
 */

export type EventFrequency = 'ONCE' | 'WEEKLY' | 'MONTHLY';
export type MonthlyMode = 'DAY_OF_MONTH' | 'NTH_WEEKDAY';

/** Stored in event.recurrenceRule (null for ONCE). Range = event.startDate .. event.endDate. */
export interface RecurrenceRule {
  /** every N weeks / months, 1..12 */
  interval: number;
  /** WEEKLY: 1 = Mon .. 7 = Sun */
  byWeekdays?: number[] | null;
  monthlyMode?: MonthlyMode | null;
  /** MONTHLY + DAY_OF_MONTH: 1..31 (months without that day are skipped) */
  byMonthDay?: number | null;
  /** MONTHLY + NTH_WEEKDAY: 1..4, -1 = last */
  bySetPos?: number | null;
  /** MONTHLY + NTH_WEEKDAY: 1..7 */
  byWeekday?: number | null;
}

const DAY_MS = 86_400_000;
export const MAX_RANGE_DAYS = 3700;

function parseDate(date: string): number {
  const [y, m, d] = date.slice(0, 10).split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function formatDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** 1 = Monday .. 7 = Sunday */
function isoWeekday(ms: number): number {
  const day = new Date(ms).getUTCDay();
  return day === 0 ? 7 : day;
}

function daysInMonth(year: number, month0: number): number {
  return new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();
}

function nthWeekdayOfMonth(year: number, month0: number, weekday: number, setPos: number): number | null {
  const last = daysInMonth(year, month0);
  if (setPos === -1) {
    for (let d = last; d >= 1; d--) {
      const ms = Date.UTC(year, month0, d);
      if (isoWeekday(ms) === weekday) return ms;
    }
    return null;
  }
  let count = 0;
  for (let d = 1; d <= last; d++) {
    const ms = Date.UTC(year, month0, d);
    if (isoWeekday(ms) === weekday && ++count === setPos) return ms;
  }
  return null;
}

export function generateDates(
  frequency: EventFrequency,
  rule: RecurrenceRule | null | undefined,
  startDate: string,
  endDate: string,
): string[] {
  if (!startDate || !endDate) return [];
  const start = parseDate(startDate);
  const end = parseDate(endDate);
  if (end < start || (end - start) / DAY_MS > MAX_RANGE_DAYS) return [];
  if (frequency === 'ONCE' || !rule) return [formatDate(start)];

  const interval = Math.max(1, rule.interval || 1);
  const dates: string[] = [];

  if (frequency === 'WEEKLY') {
    const weekdays = new Set(rule.byWeekdays ?? []);
    // Weeks are counted from the Monday of the start week.
    const firstMonday = start - (isoWeekday(start) - 1) * DAY_MS;
    for (let ms = start; ms <= end; ms += DAY_MS) {
      const week = Math.floor((ms - firstMonday) / (7 * DAY_MS));
      if (week % interval === 0 && weekdays.has(isoWeekday(ms))) dates.push(formatDate(ms));
    }
    return dates;
  }

  // MONTHLY: months are counted from the start month.
  const s = new Date(start);
  const e = new Date(end);
  for (
    let y = s.getUTCFullYear(), m = s.getUTCMonth(), i = 0;
    y < e.getUTCFullYear() || (y === e.getUTCFullYear() && m <= e.getUTCMonth());
    m === 11 ? (y++, (m = 0)) : m++, i++
  ) {
    if (i % interval !== 0) continue;
    let ms: number | null = null;
    if (rule.monthlyMode === 'DAY_OF_MONTH' && rule.byMonthDay) {
      ms = rule.byMonthDay <= daysInMonth(y, m) ? Date.UTC(y, m, rule.byMonthDay) : null;
    } else if (rule.monthlyMode === 'NTH_WEEKDAY' && rule.byWeekday && rule.bySetPos) {
      ms = nthWeekdayOfMonth(y, m, rule.byWeekday, rule.bySetPos);
    }
    if (ms != null && ms >= start && ms <= end) dates.push(formatDate(ms));
  }
  return dates;
}
