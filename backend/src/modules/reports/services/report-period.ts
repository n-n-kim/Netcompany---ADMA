import { ReportPeriod } from '../enums/report-period.enum';

export type ResolvedReportPeriod = {
  period: ReportPeriod;
  label: string;
  startDate: string;
  endDate: string;
};

export const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function resolveReportPeriod(year: number, period: ReportPeriod): ResolvedReportPeriod {
  if (period === ReportPeriod.ANNUAL) {
    return { period, label: `FY ${year}`, startDate: `${year}-01-01`, endDate: `${year}-12-31` };
  }

  if (period.startsWith('Q')) {
    const quarter = Number(period.slice(1));
    const startMonth = (quarter - 1) * 3 + 1;
    const endMonth = startMonth + 2;
    return {
      period,
      label: `Q${quarter} ${year}`,
      startDate: isoDate(year, startMonth, 1),
      endDate: isoDate(year, endMonth, daysInMonth(year, endMonth)),
    };
  }

  const month = Number(period.slice(1));
  return {
    period,
    label: `${MONTH_LABELS[month - 1]} ${year}`,
    startDate: isoDate(year, month, 1),
    endDate: isoDate(year, month, daysInMonth(year, month)),
  };
}
export function monthsInPeriod(period: ResolvedReportPeriod): Array<{ key: string; label: string; startDate: string; endDate: string }> {
  const start = parseIso(period.startDate);
  const end = parseIso(period.endDate);
  const result: Array<{ key: string; label: string; startDate: string; endDate: string }> = [];
  let year = start.getUTCFullYear();
  let month = start.getUTCMonth() + 1;
  const endKey = end.getUTCFullYear() * 100 + end.getUTCMonth() + 1;
  while (year * 100 + month <= endKey) {
    result.push({
      key: `${year}-${String(month).padStart(2, '0')}`,
      label: MONTH_LABELS[month - 1],
      startDate: isoDate(year, month, 1),
      endDate: isoDate(year, month, daysInMonth(year, month)),
    });
    month += 1;
    if (month === 13) {
      year += 1;
      month = 1;
    }
  }
  return result;
}

export function inclusiveDays(startDate: string, endDate: string): number {
  return Math.max(0, Math.floor((parseIso(endDate).getTime() - parseIso(startDate).getTime()) / 86_400_000) + 1);
}

export function clampDate(value: string, min: string, max: string): string {
  return value < min ? min : value > max ? max : value;
}

export function dateInRange(value: string, startDate: string, endDate: string): boolean {
  return value >= startDate && value <= endDate;
}

export function monthNumber(value: string): number {
  return Number(value.slice(5, 7));
}

export function previousMonthPeriod(reference = new Date()): { year: number; period: ReportPeriod } {
  const first = new Date(Date.UTC(reference.getUTCFullYear(), reference.getUTCMonth(), 1));
  first.setUTCMonth(first.getUTCMonth() - 1);
  const month = first.getUTCMonth() + 1;
  return { year: first.getUTCFullYear(), period: `M${String(month).padStart(2, '0')}` as ReportPeriod };
}

export function isoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function parseIso(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}
