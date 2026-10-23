/**
 * Hàm thuần sinh danh sách buổi từ recurrence rule + exception.
 * Không phụ thuộc DB / Nest. Múi giờ xử lý bằng Intl (không cần thư viện ngoài).
 */

export type RecurrenceRuleInput = {
  frequency: 'ONCE' | 'DAILY' | 'WEEKLY' | 'MONTHLY';
  interval: number;
  byWeekday?: number[] | null; // 1 = Thứ 2 … 7 = Chủ nhật
  byMonthDay?: number[] | null; // 1..31
  activeFromMonth?: number | null; // 1..12
  activeToMonth?: number | null; // 1..12
  seriesStartDate: string; // 'YYYY-MM-DD'
  seriesEndDate: string; // 'YYYY-MM-DD'
  sessionStartTime: string; // 'HH:mm' hoặc 'HH:mm:ss'
  sessionDurationMinutes: number;
  timezone: string; // IANA
};

export type RecurrenceExceptionInput = {
  id?: string;
  originalDate: string; // 'YYYY-MM-DD'
  type: 'SKIP' | 'RESCHEDULE';
  overrideDate?: string | null;
  overrideSessionStartTime?: string | null;
  overrideDurationMinutes?: number | null;
};

export type Session = {
  originalDate: string;
  startAt: Date;
  endAt: Date;
  status: 'SCHEDULED' | 'RESCHEDULED';
  exceptionId?: string;
};

export type GenerateSessionsResult = {
  sessions: Session[];
  skippedDates: string[];
  orphanExceptionIds: string[];
};

const DAY_MS = 24 * 60 * 60 * 1000;

function parseDate(date: string): number {
  const [y, m, d] = date.slice(0, 10).split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function formatDate(utcMs: number): string {
  return new Date(utcMs).toISOString().slice(0, 10);
}

function parseTime(time: string): { h: number; m: number; s: number } {
  const [h, m, s] = time.split(':').map(Number);
  return { h: h || 0, m: m || 0, s: s || 0 };
}

/** Độ lệch (ms) của múi giờ so với UTC tại thời điểm utcMs (dương = sớm hơn UTC). */
function tzOffsetMs(timeZone: string, utcMs: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(new Date(utcMs));
  const get = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

/** Ngày + giờ địa phương theo `timeZone` → thời điểm UTC. */
export function zonedToUtc(date: string, time: string, timeZone: string): Date {
  const { h, m, s } = parseTime(time);
  const localMs = parseDate(date) + ((h * 60 + m) * 60 + s) * 1000;
  let utcMs = localMs - tzOffsetMs(timeZone, localMs);
  // Bước hiệu chỉnh cho trường hợp offset đổi (DST) giữa hai thời điểm.
  utcMs = localMs - tzOffsetMs(timeZone, utcMs);
  return new Date(utcMs);
}

export function isValidTimezone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** Số thứ ISO của ngày (1 = Thứ 2 … 7 = Chủ nhật). */
function isoWeekday(utcMs: number): number {
  const day = new Date(utcMs).getUTCDay();
  return day === 0 ? 7 : day;
}

function inActiveMonths(rule: RecurrenceRuleInput, month: number): boolean {
  if (rule.activeFromMonth == null || rule.activeToMonth == null) return true;
  return month >= rule.activeFromMonth && month <= rule.activeToMonth;
}

/** Bước 1: các ngày (lịch địa phương) do rule sinh ra, chưa áp exception. */
export function generateRuleDates(rule: RecurrenceRuleInput): string[] {
  const start = parseDate(rule.seriesStartDate);
  const end = parseDate(rule.seriesEndDate);
  if (start > end) return [];

  const interval = Math.max(1, rule.interval || 1);
  const dates: string[] = [];

  if (rule.frequency === 'ONCE') {
    if (inActiveMonths(rule, new Date(start).getUTCMonth() + 1)) dates.push(formatDate(start));
    return dates;
  }

  const startWeekMonday = start - (isoWeekday(start) - 1) * DAY_MS;
  const startDate = new Date(start);
  const weekdays = new Set(rule.byWeekday ?? []);
  const monthDays = new Set(rule.byMonthDay ?? []);

  for (let cur = start; cur <= end; cur += DAY_MS) {
    const curDate = new Date(cur);
    if (!inActiveMonths(rule, curDate.getUTCMonth() + 1)) continue;

    if (rule.frequency === 'DAILY') {
      if (Math.round((cur - start) / DAY_MS) % interval === 0) dates.push(formatDate(cur));
    } else if (rule.frequency === 'WEEKLY') {
      if (!weekdays.has(isoWeekday(cur))) continue;
      const weekMonday = cur - (isoWeekday(cur) - 1) * DAY_MS;
      const weekIndex = Math.round((weekMonday - startWeekMonday) / (7 * DAY_MS));
      if (weekIndex % interval === 0) dates.push(formatDate(cur));
    } else if (rule.frequency === 'MONTHLY') {
      // Duyệt từng ngày nên tháng không có ngày 31 (v.v.) tự bị bỏ qua.
      if (!monthDays.has(curDate.getUTCDate())) continue;
      const monthIndex =
        (curDate.getUTCFullYear() - startDate.getUTCFullYear()) * 12 +
        (curDate.getUTCMonth() - startDate.getUTCMonth());
      if (monthIndex % interval === 0) dates.push(formatDate(cur));
    }
  }
  return dates;
}

/** Bước 2: ghép ngày + giờ theo timezone của rule. */
export function buildSessionTimes(
  rule: Pick<RecurrenceRuleInput, 'sessionStartTime' | 'sessionDurationMinutes' | 'timezone'>,
  date: string,
  overrides: { startTime?: string | null; durationMinutes?: number | null } = {},
): { startAt: Date; endAt: Date } {
  const startAt = zonedToUtc(date, overrides.startTime ?? rule.sessionStartTime, rule.timezone);
  const duration = overrides.durationMinutes ?? rule.sessionDurationMinutes;
  return { startAt, endAt: new Date(startAt.getTime() + duration * 60 * 1000) };
}

export function generateSessions(
  rule: RecurrenceRuleInput,
  exceptions: RecurrenceExceptionInput[] = [],
): GenerateSessionsResult {
  const ruleDates = generateRuleDates(rule);
  const ruleDateSet = new Set(ruleDates);

  const exceptionByDate = new Map<string, RecurrenceExceptionInput>();
  const orphanExceptionIds: string[] = [];
  for (const exception of exceptions) {
    const originalDate = exception.originalDate.slice(0, 10);
    if (ruleDateSet.has(originalDate)) {
      exceptionByDate.set(originalDate, exception);
    } else if (exception.id) {
      orphanExceptionIds.push(exception.id);
    }
  }

  const sessions: Session[] = [];
  const skippedDates: string[] = [];

  for (const originalDate of ruleDates) {
    const exception = exceptionByDate.get(originalDate);

    if (exception?.type === 'SKIP') {
      skippedDates.push(originalDate);
      continue;
    }

    if (exception?.type === 'RESCHEDULE') {
      const { startAt, endAt } = buildSessionTimes(
        rule,
        exception.overrideDate ?? originalDate,
        {
          startTime: exception.overrideSessionStartTime,
          durationMinutes: exception.overrideDurationMinutes,
        },
      );
      sessions.push({ originalDate, startAt, endAt, status: 'RESCHEDULED', exceptionId: exception.id });
      continue;
    }

    const { startAt, endAt } = buildSessionTimes(rule, originalDate);
    sessions.push({ originalDate, startAt, endAt, status: 'SCHEDULED' });
  }

  sessions.sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  return { sessions, skippedDates, orphanExceptionIds };
}

/** Cột dẫn xuất của recurrence_rule, tính từ danh sách buổi. */
export function deriveOccurrenceColumns(sessions: Session[]): {
  occurrenceCount: number;
  firstOccurrenceAt: Date | null;
  lastOccurrenceAt: Date | null;
} {
  return {
    occurrenceCount: sessions.length,
    firstOccurrenceAt: sessions[0]?.startAt ?? null,
    lastOccurrenceAt: sessions[sessions.length - 1]?.startAt ?? null,
  };
}
