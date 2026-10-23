import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateSessions, RecurrenceRuleInput } from './generate-sessions';
import { agendaFitsSession, findSessionsOutsideFiscalYear } from './recurrence-validation';
import { checkScheduleShape } from './recurrence-schedule.schema';
import { RecurrenceFrequency } from '../../recurrence-rule/enums/recurrence-frequency.enum';

const base: RecurrenceRuleInput = {
  frequency: 'ONCE',
  interval: 1,
  seriesStartDate: '2026-01-09',
  seriesEndDate: '2026-01-09',
  sessionStartTime: '21:00:00',
  sessionDurationMinutes: 120,
  timezone: 'Asia/Ho_Chi_Minh',
};
const dates = (r: RecurrenceRuleInput, e = []) => generateSessions(r, e).sessions.map((s) => s.originalDate);

test('ONCE', () => {
  const { sessions } = generateSessions(base);
  assert.equal(sessions.length, 1);
  assert.equal(sessions[0].startAt.toISOString(), '2026-01-09T14:00:00.000Z');
});

test('DAILY interval 1 and 3', () => {
  const r = { ...base, frequency: 'DAILY' as const, seriesEndDate: '2026-01-15' };
  assert.equal(dates(r).length, 7);
  assert.deepEqual(dates({ ...r, interval: 3 }), ['2026-01-09', '2026-01-12', '2026-01-15']);
});

test('WEEKLY single, multiple, interval 2', () => {
  const r = { ...base, frequency: 'WEEKLY' as const, seriesEndDate: '2026-02-06', byWeekday: [5] };
  assert.deepEqual(dates(r), ['2026-01-09', '2026-01-16', '2026-01-23', '2026-01-30', '2026-02-06']);
  assert.deepEqual(dates({ ...r, byWeekday: [1, 5] }).slice(0, 3), ['2026-01-09', '2026-01-12', '2026-01-16']);
  assert.deepEqual(dates({ ...r, interval: 2 }), ['2026-01-09', '2026-01-23', '2026-02-06']);
});

test('WEEKLY interval 2 counts weeks from the week of the start date', () => {
  // start Wed 2026-01-07; Monday of that week is week 0 → Mon 01-12 is week 1 (skipped)
  const r = { ...base, frequency: 'WEEKLY' as const, seriesStartDate: '2026-01-07', seriesEndDate: '2026-01-26', byWeekday: [1, 3], interval: 2 };
  assert.deepEqual(dates(r), ['2026-01-07', '2026-01-19', '2026-01-21']);
});

test('MONTHLY day 31 skips short months', () => {
  const r = { ...base, frequency: 'MONTHLY' as const, seriesStartDate: '2026-01-01', seriesEndDate: '2026-05-31', byMonthDay: [31] };
  assert.deepEqual(dates(r), ['2026-01-31', '2026-03-31', '2026-05-31']);
  assert.deepEqual(dates({ ...r, interval: 2 }), ['2026-01-31', '2026-03-31', '2026-05-31']);
});

test('active month window', () => {
  const r = { ...base, frequency: 'DAILY' as const, seriesStartDate: '2026-01-30', seriesEndDate: '2026-03-02', activeFromMonth: 2, activeToMonth: 2 };
  assert.equal(dates(r).length, 28);
});

test('overnight session in Asia/Ho_Chi_Minh', () => {
  const { sessions } = generateSessions({ ...base, sessionDurationMinutes: 210 });
  assert.equal(sessions[0].endAt.toISOString(), '2026-01-09T17:30:00.000Z'); // 00:30 on 01-10 local
});

test('series end not on repeat day → last session is previous repeat', () => {
  const r = { ...base, frequency: 'DAILY' as const, interval: 3, seriesEndDate: '2026-01-17' };
  assert.equal(dates(r).at(-1), '2026-01-15');
});

test('SKIP last session moves last date back; RESCHEDULE reorders; orphan', () => {
  const r = { ...base, frequency: 'DAILY' as const, seriesEndDate: '2026-01-11' };
  const res = generateSessions(r, [
    { id: 'a', originalDate: '2026-01-11', type: 'SKIP' },
    { id: 'b', originalDate: '2026-01-09', type: 'RESCHEDULE', overrideDate: '2026-01-12', overrideDurationMinutes: 60 },
    { id: 'c', originalDate: '2026-02-01', type: 'SKIP' },
  ]);
  assert.deepEqual(res.skippedDates, ['2026-01-11']);
  assert.deepEqual(res.orphanExceptionIds, ['c']);
  assert.deepEqual(res.sessions.map((s) => s.originalDate), ['2026-01-10', '2026-01-09']);
  assert.equal(res.sessions[1].status, 'RESCHEDULED');
  assert.equal(res.sessions[1].exceptionId, 'b');
  assert.equal(res.sessions[1].endAt.getTime() - res.sessions[1].startAt.getTime(), 3600_000);
});

test('DST timezone conversion', () => {
  const { sessions } = generateSessions({ ...base, timezone: 'America/New_York', seriesStartDate: '2026-07-01', seriesEndDate: '2026-07-01', sessionStartTime: '09:00' });
  assert.equal(sessions[0].startAt.toISOString(), '2026-07-01T13:00:00.000Z');
});

test('agenda fit and fiscal year', () => {
  const rule = { sessionStartTime: '21:00:00', sessionDurationMinutes: 210 };
  assert.ok(agendaFitsSession({ startTime: '23:00', endTime: '00:30' }, rule));
  assert.ok(!agendaFitsSession({ startTime: '20:00', endTime: '22:00' }, rule));
  assert.ok(!agendaFitsSession({ startTime: '23:00', endTime: '01:00' }, rule));
  const { sessions } = generateSessions({ ...base, sessionDurationMinutes: 210 });
  const fy = { startedDate: new Date('2026-01-01T00:00:00Z'), endedDate: new Date('2026-01-09T17:00:00Z') };
  assert.equal(findSessionsOutsideFiscalYear(sessions, fy).length, 1);
});

test('schedule shape checks', () => {
  const ok = { ...base, frequency: RecurrenceFrequency.ONCE };
  assert.deepEqual(checkScheduleShape(ok), []);
  assert.ok(checkScheduleShape({ ...ok, frequency: RecurrenceFrequency.WEEKLY }).length > 0);
  assert.ok(checkScheduleShape({ ...ok, timezone: 'Mars/Base' }).length > 0);
  assert.ok(checkScheduleShape({ ...ok, activeFromMonth: 3 }).length > 0);
  assert.ok(checkScheduleShape({ ...ok, seriesEndDate: '2026-01-10' }).length > 0);
});
