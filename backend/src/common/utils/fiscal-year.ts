import { FiscalYear } from 'src/modules/fiscal-year/entities/fiscal-year.entity';

/**
 * FY<N> is the budget of year N: planned during year N-1, operated during year N.
 * At any time: planning year = current year + 1, operation year = current year.
 */
export function operationRange(fiscalYear: Pick<FiscalYear, 'year'>): { from: string; to: string } {
  return { from: `${fiscalYear.year}-01-01`, to: `${fiscalYear.year}-12-31` };
}

/** Calendar year in Vietnam time (the jobs and the "current year" follow it). */
export function currentYear(now = new Date()): number {
  return Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric' }).format(now));
}

/** Today as 'YYYY-MM-DD' in Vietnam time. */
export function todayVn(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(now);
}
