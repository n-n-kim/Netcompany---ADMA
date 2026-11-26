/**
 * Pure function: the dates ('YYYY-MM-DD') of an event, from its frequency + rule + date range.
 * No DB / Nest dependency. Dates only (no time zone math needed: times live on the event).
 */
import { EventFrequency, MonthlyMode } from '../enums/event-frequency.enum';
import type { RecurrenceRule } from './recurrence-rule';

const DAY_MS = 86_400_000;
/** Guard against absurd ranges. */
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

/** n-th (1..4) or last (-1) given weekday of a month, null if it does not exist. */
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
  const start = parseDate(startDate);
  const end = parseDate(endDate);
  if (end < start || (end - start) / DAY_MS > MAX_RANGE_DAYS) return [];
  if (frequency === EventFrequency.ONCE || !rule) return [formatDate(start)];

  const interval = Math.max(1, rule.interval || 1);
  const dates: string[] = [];

  if (frequency === EventFrequency.WEEKLY) {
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
    if (rule.monthlyMode === MonthlyMode.DAY_OF_MONTH && rule.byMonthDay) {
      ms = rule.byMonthDay <= daysInMonth(y, m) ? Date.UTC(y, m, rule.byMonthDay) : null;
    } else if (rule.monthlyMode === MonthlyMode.NTH_WEEKDAY && rule.byWeekday && rule.bySetPos) {
      ms = nthWeekdayOfMonth(y, m, rule.byWeekday, rule.bySetPos);
    }
    if (ms != null && ms >= start && ms <= end) dates.push(formatDate(ms));
  }
  return dates;
}
