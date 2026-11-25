import { FiscalYear } from 'src/modules/fiscal-year/entities/fiscal-year.entity';

/**
 * FY<N> is planned during year N and operated in year N+1.
 * Events and their dates must fall inside the operation year.
 */
export function operationRange(fiscalYear: Pick<FiscalYear, 'year'>): { from: string; to: string } {
  const year = fiscalYear.year + 1;
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}
