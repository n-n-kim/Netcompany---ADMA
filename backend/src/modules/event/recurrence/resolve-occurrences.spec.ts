import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkOccurrences, defaultOccurrences, mergeWithExisting, OccurrenceDraft } from './resolve-occurrences';
import { EventFrequency } from '../enums/event-frequency.enum';
import { OccurrenceSource, OccurrenceStatus } from '../../occurrence/enums/occurrence.enum';

const { RULE, MANUAL } = OccurrenceSource;
const { PLANNED, EXCLUDED } = OccurrenceStatus;
const weekly = { frequency: EventFrequency.WEEKLY, startDate: '2027-01-04', endDate: '2027-01-17' };
const ruleDates = ['2027-01-04', '2027-01-06', '2027-01-11', '2027-01-13'];
const d = (occurrenceDate: string, source = RULE, status: OccurrenceDraft['status'] = PLANNED): OccurrenceDraft => ({
  occurrenceDate,
  source,
  status,
});

test('default: ONCE -> start date, recurring -> all rule dates', () => {
  const once = { frequency: EventFrequency.ONCE, startDate: '2027-03-21', endDate: '2027-03-21' };
  assert.deepEqual(defaultOccurrences(once, ['2027-03-21']), [d('2027-03-21', MANUAL)]);
  assert.deepEqual(defaultOccurrences(weekly, ruleDates), ruleDates.map((x) => d(x)));
});

test('valid client list: rule dates + one excluded + one manual', () => {
  const list = [d('2027-01-04'), d('2027-01-06', RULE, EXCLUDED), d('2027-01-11'), d('2027-01-13'), d('2027-01-15', MANUAL)];
  assert.deepEqual(checkOccurrences(weekly, ruleDates, list), []);
});

test('client list rejected when it does not match the rule', () => {
  const missing = [d('2027-01-04'), d('2027-01-06'), d('2027-01-11')];
  assert.match(checkOccurrences(weekly, ruleDates, missing).join(), /Rule dates missing: 2027-01-13/);

  const extra = [...ruleDates.map((x) => d(x)), d('2027-01-15')];
  assert.match(checkOccurrences(weekly, ruleDates, extra).join(), /Not produced by the rule: 2027-01-15/);

  const manualOnRule = [...ruleDates.map((x) => d(x)), d('2027-01-06', MANUAL)];
  assert.ok(checkOccurrences(weekly, ruleDates, manualOnRule).length > 0);

  const outside = [...ruleDates.map((x) => d(x)), d('2027-02-01', MANUAL)];
  assert.match(checkOccurrences(weekly, ruleDates, outside).join(), /outside the event dates/);

  const excludedManual = [...ruleDates.map((x) => d(x)), d('2027-01-15', MANUAL, EXCLUDED)];
  assert.match(checkOccurrences(weekly, ruleDates, excludedManual).join(), /only a rule date can be excluded/);

  const allExcluded = ruleDates.map((x) => d(x, RULE, EXCLUDED));
  assert.match(checkOccurrences(weekly, ruleDates, allExcluded).join(), /At least one date/);
});

test('merge keeps excluded rule dates and manual dates inside the new range', () => {
  const existing = [d('2027-01-04'), d('2027-01-06', RULE, EXCLUDED), d('2027-01-15', MANUAL), d('2027-01-20', MANUAL)];
  const merged = mergeWithExisting(weekly, ruleDates, existing);
  assert.deepEqual(
    merged.map((o) => [o.occurrenceDate, o.source, o.status]),
    [
      ['2027-01-04', RULE, PLANNED],
      ['2027-01-06', RULE, EXCLUDED],
      ['2027-01-11', RULE, PLANNED],
      ['2027-01-13', RULE, PLANNED],
      ['2027-01-15', MANUAL, PLANNED],
    ],
  );
});
