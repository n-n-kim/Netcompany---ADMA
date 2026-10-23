export interface RecurrenceRuleInput {
  frequency: 'ONCE' | 'DAILY' | 'WEEKLY' | 'MONTHLY';
  interval?: number;
  byWeekday?: number[] | null;     // 1=Mon .. 7=Sun
  byMonthDay?: number[] | null;    // 1..31
  activeFromMonth?: number | null; // 1..12
  activeToMonth?: number | null;   // 1..12
  seriesStartDate: string | Date;  // YYYY-MM-DD
  seriesEndDate: string | Date;    // YYYY-MM-DD
  sessionStartTime: string;        // HH:mm or HH:mm:ss
  sessionDurationMinutes: number;
  timezone?: string;
}

export interface RecurrenceExceptionInput {
  originalDate: string | Date;     // YYYY-MM-DD
  type: 'SKIP' | 'RESCHEDULE';
  overrideDate?: string | Date | null;
  overrideSessionStartTime?: string | null;
  overrideDurationMinutes?: number | null;
}

export interface GeneratedSession {
  originalDate: string; // YYYY-MM-DD
  startAt: Date;
  endAt: Date;
  isRescheduled: boolean;
  status: 'SCHEDULED' | 'SKIPPED' | 'RESCHEDULED';
}

function toDateString(d: Date | string): string {
  if (typeof d === 'string') return d.slice(0, 10);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseTime(timeStr: string): { hours: number; minutes: number } {
  const [h, m] = timeStr.split(':').map(Number);
  return { hours: h || 0, minutes: m || 0 };
}

export function generateSessions(
  rule: RecurrenceRuleInput,
  exceptions: RecurrenceExceptionInput[] = [],
): GeneratedSession[] {
  const startStr = toDateString(rule.seriesStartDate);
  const endStr = toDateString(rule.seriesEndDate);
  const [sy, sm, sd] = startStr.split('-').map(Number);
  const [ey, em, ed] = endStr.split('-').map(Number);

  const startDate = new Date(Date.UTC(sy, sm - 1, sd));
  const endDate = new Date(Date.UTC(ey, em - 1, ed));

  if (startDate > endDate) return [];

  const interval = Math.max(1, rule.interval || 1);
  const rawDates: string[] = [];
  const cur = new Date(startDate);

  if (rule.frequency === 'ONCE') {
    rawDates.push(startStr);
  } else if (rule.frequency === 'DAILY') {
    while (cur <= endDate) {
      rawDates.push(toDateString(cur));
      cur.setUTCDate(cur.getUTCDate() + interval);
    }
  } else if (rule.frequency === 'WEEKLY') {
    const weekdaySet = new Set(rule.byWeekday || []);
    // Map ISO weekday (1=Mon..7=Sun) from Date.getUTCDay() (0=Sun..6=Sat)
    const getIsoWeekday = (d: Date) => (d.getUTCDay() === 0 ? 7 : d.getUTCDay());

    // Monday of starting week
    const startWeekMonday = new Date(startDate);
    const startIso = getIsoWeekday(startWeekMonday);
    startWeekMonday.setUTCDate(startWeekMonday.getUTCDate() - (startIso - 1));

    while (cur <= endDate) {
      const curIsoWeekday = getIsoWeekday(cur);
      const curMonth = cur.getUTCMonth() + 1;

      // Active month check
      const inActiveMonth =
        rule.activeFromMonth && rule.activeToMonth
          ? curMonth >= rule.activeFromMonth && curMonth <= rule.activeToMonth
          : true;

      if (inActiveMonth && weekdaySet.has(curIsoWeekday)) {
        // Week interval check
        const curWeekMonday = new Date(cur);
        curWeekMonday.setUTCDate(curWeekMonday.getUTCDate() - (curIsoWeekday - 1));
        const diffWeeks = Math.round(
          (curWeekMonday.getTime() - startWeekMonday.getTime()) / (7 * 24 * 60 * 60 * 1000),
        );
        if (diffWeeks >= 0 && diffWeeks % interval === 0) {
          rawDates.push(toDateString(cur));
        }
      }
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
  } else if (rule.frequency === 'MONTHLY') {
    const monthDaySet = new Set(rule.byMonthDay || []);
    while (cur <= endDate) {
      const curMonth = cur.getUTCMonth() + 1;
      const curDay = cur.getUTCDate();

      const inActiveMonth =
        rule.activeFromMonth && rule.activeToMonth
          ? curMonth >= rule.activeFromMonth && curMonth <= rule.activeToMonth
          : true;

      const diffMonths =
        (cur.getUTCFullYear() - startDate.getUTCFullYear()) * 12 +
        (cur.getUTCMonth() - startDate.getUTCMonth());

      if (inActiveMonth && diffMonths % interval === 0 && monthDaySet.has(curDay)) {
        rawDates.push(toDateString(cur));
      }
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
  }

  // Build exceptions map
  const excMap = new Map<string, RecurrenceExceptionInput>();
  for (const exc of exceptions) {
    excMap.set(toDateString(exc.originalDate), exc);
  }

  const { hours: defaultHours, minutes: defaultMinutes } = parseTime(rule.sessionStartTime);
  const defaultDuration = rule.sessionDurationMinutes;

  const sessions: GeneratedSession[] = [];

  for (const origDateStr of rawDates) {
    const exc = excMap.get(origDateStr);
    if (exc && exc.type === 'SKIP') {
      continue; // Skip this date
    }

    let isRescheduled = false;
    let targetDateStr = origDateStr;
    let targetHours = defaultHours;
    let targetMinutes = defaultMinutes;
    let targetDuration = defaultDuration;

    if (exc && exc.type === 'RESCHEDULE') {
      isRescheduled = true;
      if (exc.overrideDate) {
        targetDateStr = toDateString(exc.overrideDate);
      }
      if (exc.overrideSessionStartTime) {
        const parsed = parseTime(exc.overrideSessionStartTime);
        targetHours = parsed.hours;
        targetMinutes = parsed.minutes;
      }
      if (exc.overrideDurationMinutes) {
        targetDuration = exc.overrideDurationMinutes;
      }
    }

    const [ty, tm, td] = targetDateStr.split('-').map(Number);
    const startAt = new Date(ty, tm - 1, td, targetHours, targetMinutes, 0);
    const endAt = new Date(startAt.getTime() + targetDuration * 60 * 1000);

    sessions.push({
      originalDate: origDateStr,
      startAt,
      endAt,
      isRescheduled,
      status: isRescheduled ? 'RESCHEDULED' : 'SCHEDULED',
    });
  }

  sessions.sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  return sessions;
}

