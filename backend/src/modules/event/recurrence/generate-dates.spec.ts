import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateDates } from './generate-dates';
import { checkRecurrenceRule } from './recurrence-rule';
import { EventFrequency, MonthlyMode } from '../enums/event-frequency.enum';

test('ONCE -> only the start date', () => {
  assert.deepEqual(generateDates(EventFrequency.ONCE, null, '2027-03-21', '2027-03-21'), ['2027-03-21']);
});

test('WEEKLY Mon + Wed', () => {
  assert.deepEqual(
    generateDates(EventFrequency.WEEKLY, { interval: 1, byWeekdays: [1, 3] }, '2027-01-04', '2027-01-17'),
    ['2027-01-04', '2027-01-06', '2027-01-11', '2027-01-13'],
  );
});

test('WEEKLY every 2 weeks, counted from the start week', () => {
  // 2027-01-06 is a Wednesday; the start week is 4..10 Jan
  assert.deepEqual(
    generateDates(EventFrequency.WEEKLY, { interval: 2, byWeekdays: [1, 5] }, '2027-01-06', '2027-01-31'),
    ['2027-01-08', '2027-01-18', '2027-01-22'],
  );
});

test('MONTHLY day 31 skips short months', () => {
  assert.deepEqual(
    generateDates(
      EventFrequency.MONTHLY,
      { interval: 1, monthlyMode: MonthlyMode.DAY_OF_MONTH, byMonthDay: 31 },
      '2027-01-01',
      '2027-04-30',
    ),
    ['2027-01-31', '2027-03-31'],
  );
});

test('MONTHLY 2nd Tuesday and last Friday', () => {
  assert.deepEqual(
    generateDates(
      EventFrequency.MONTHLY,
      { interval: 1, monthlyMode: MonthlyMode.NTH_WEEKDAY, bySetPos: 2, byWeekday: 2 },
      '2027-01-01',
      '2027-03-31',
    ),
    ['2027-01-12', '2027-02-09', '2027-03-09'],
  );
  assert.deepEqual(
    generateDates(
      EventFrequency.MONTHLY,
      { interval: 2, monthlyMode: MonthlyMode.NTH_WEEKDAY, bySetPos: -1, byWeekday: 5 },
      '2027-01-01',
      '2027-05-31',
    ),
    ['2027-01-29', '2027-03-26', '2027-05-28'],
  );
});

test('dates outside the range are dropped', () => {
  assert.deepEqual(
    generateDates(
      EventFrequency.MONTHLY,
      { interval: 1, monthlyMode: MonthlyMode.DAY_OF_MONTH, byMonthDay: 5 },
      '2027-01-10',
      '2027-02-04',
    ),
    [],
  );
});

test('rule must match the frequency', () => {
  assert.deepEqual(checkRecurrenceRule(EventFrequency.ONCE, null), []);
  assert.equal(checkRecurrenceRule(EventFrequency.ONCE, { interval: 1 }).length, 1);
  assert.equal(checkRecurrenceRule(EventFrequency.WEEKLY, null).length, 1);
  assert.equal(checkRecurrenceRule(EventFrequency.WEEKLY, { interval: 1, byWeekdays: [] }).length, 1);
  assert.equal(checkRecurrenceRule(EventFrequency.MONTHLY, { interval: 1 }).length, 1);
  assert.deepEqual(
    checkRecurrenceRule(EventFrequency.MONTHLY, { interval: 1, monthlyMode: MonthlyMode.DAY_OF_MONTH, byMonthDay: 1 }),
    [],
  );
});
