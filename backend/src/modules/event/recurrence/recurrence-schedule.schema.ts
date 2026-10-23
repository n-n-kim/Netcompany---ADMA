import { z } from 'zod';
import { RecurrenceFrequency } from '../../recurrence-rule/enums/recurrence-frequency.enum';
import { isValidTimezone } from './generate-sessions';

const MAX_SERIES_DAYS = 3700;

export const timeString = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Time must be HH:mm or HH:mm:ss')
  .transform((v) => (v.length === 5 ? `${v}:00` : v));

export const dateString = z.iso.date();

const monthNumber = z.number().int().min(1).max(12);

/** Các cột lịch của recurrence_rule mà client được phép ghi (không gồm 3 cột dẫn xuất). */
export const scheduleBaseShape = {
  frequency: z.enum(RecurrenceFrequency),
  interval: z.number().int().min(1),
  byWeekday: z.array(z.number().int().min(1).max(7)).nullish(),
  byMonthDay: z.array(z.number().int().min(1).max(31)).nullish(),
  activeFromMonth: monthNumber.nullish(),
  activeToMonth: monthNumber.nullish(),
  seriesStartDate: dateString,
  seriesEndDate: dateString,
  sessionStartTime: timeString,
  sessionDurationMinutes: z.number().int().min(1),
  timezone: z.string().max(50),
};

/** Dùng cho tạo mới: interval và timezone có mặc định. */
export const scheduleFieldsShape = {
  ...scheduleBaseShape,
  interval: scheduleBaseShape.interval.default(1),
  timezone: scheduleBaseShape.timezone.default('Asia/Ho_Chi_Minh'),
};

export type ScheduleShapeInput = {
  frequency: RecurrenceFrequency;
  interval: number;
  byWeekday?: number[] | null;
  byMonthDay?: number[] | null;
  activeFromMonth?: number | null;
  activeToMonth?: number | null;
  seriesStartDate: string;
  seriesEndDate: string;
  sessionDurationMinutes: number;
  timezone: string;
};

/** Ràng buộc chéo giữa các cột lịch. Trả về danh sách lỗi (rỗng là hợp lệ). */
export function checkScheduleShape(rule: ScheduleShapeInput): string[] {
  const errors: string[] = [];
  const { frequency, byWeekday, byMonthDay } = rule;

  if (rule.seriesEndDate < rule.seriesStartDate) {
    errors.push('seriesEndDate must be on or after seriesStartDate');
  } else if (
    (Date.parse(rule.seriesEndDate) - Date.parse(rule.seriesStartDate)) / 86_400_000 > MAX_SERIES_DAYS
  ) {
    errors.push(`Series cannot span more than ${MAX_SERIES_DAYS} days`);
  }
  if (frequency === RecurrenceFrequency.ONCE && rule.seriesStartDate !== rule.seriesEndDate) {
    errors.push('ONCE schedule requires seriesStartDate equal to seriesEndDate');
  }
  if (frequency === RecurrenceFrequency.WEEKLY) {
    if (!byWeekday?.length) errors.push('WEEKLY schedule requires byWeekday');
  }
  if (byWeekday && new Set(byWeekday).size !== byWeekday.length) {
    errors.push('byWeekday must not contain duplicates');
  }
  if (frequency === RecurrenceFrequency.MONTHLY) {
    if (!byMonthDay?.length) errors.push('MONTHLY schedule requires byMonthDay');
  }
  if (byMonthDay && new Set(byMonthDay).size !== byMonthDay.length) {
    errors.push('byMonthDay must not contain duplicates');
  }
  const fromSet = rule.activeFromMonth != null;
  const toSet = rule.activeToMonth != null;
  if (fromSet !== toSet) {
    errors.push('activeFromMonth and activeToMonth must be provided together');
  } else if (fromSet && rule.activeFromMonth! > rule.activeToMonth!) {
    errors.push('activeFromMonth must not be greater than activeToMonth');
  }
  if (!isValidTimezone(rule.timezone)) errors.push('timezone must be a valid IANA timezone');
  return errors;
}

export function refineSchedule(rule: ScheduleShapeInput, ctx: z.RefinementCtx): void {
  for (const message of checkScheduleShape(rule)) {
    ctx.addIssue({ code: 'custom', message });
  }
}
