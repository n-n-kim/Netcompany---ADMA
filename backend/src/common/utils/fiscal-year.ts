import { FiscalYear } from 'src/modules/fiscal-year/entities/fiscal-year.entity';

export function isFiscalYearEnded(fiscalYear: Pick<FiscalYear, 'endedDate'>): boolean {
  return new Date() >= fiscalYear.endedDate;
}
