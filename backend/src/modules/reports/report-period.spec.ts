import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ReportPeriod } from './enums/report-period.enum';
import { inclusiveDays, monthsInPeriod, previousMonthPeriod, resolveReportPeriod } from './report-period';

describe('report period', () => {
  it('resolves annual, quarterly and monthly boundaries', () => {
    assert.deepEqual(resolveReportPeriod(2027, ReportPeriod.ANNUAL), {
      period: ReportPeriod.ANNUAL,
      label: 'FY 2027',
      startDate: '2027-01-01',
      endDate: '2027-12-31',
    });
    assert.equal(resolveReportPeriod(2027, ReportPeriod.Q2).startDate, '2027-04-01');
    assert.equal(resolveReportPeriod(2027, ReportPeriod.Q2).endDate, '2027-06-30');
    assert.equal(resolveReportPeriod(2028, ReportPeriod.M02).endDate, '2028-02-29');
  });

  it('creates the expected chart buckets', () => {
    const quarter = resolveReportPeriod(2027, ReportPeriod.Q4);
    assert.deepEqual(monthsInPeriod(quarter).map((entry) => entry.key), ['2027-10', '2027-11', '2027-12']);
    assert.equal(inclusiveDays(quarter.startDate, quarter.endDate), 92);
  });

  it('selects the previous month across a year boundary', () => {
    assert.deepEqual(previousMonthPeriod(new Date('2027-01-15T00:00:00Z')), { year: 2026, period: ReportPeriod.M12 });
  });
});
