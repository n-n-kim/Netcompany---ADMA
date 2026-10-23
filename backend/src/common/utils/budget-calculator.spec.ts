import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BudgetCalculator } from './budget-calculator';

const base = {
  id: 'e',
  expectedParticipants: 10,
  items: [
    { id: 'a', breakdownId: 'b1', dependsOnParticipant: true, quantity: 99, unitPrice: 1000 }, // 10 × 1000 = 10_000
    { id: 'b', breakdownId: 'b1', dependsOnParticipant: false, quantity: 2, unitPrice: 5000 }, // 10_000
  ],
  sessions: [{ originalDate: '2026-01-09' }, { originalDate: '2026-01-16' }],
  plannedOccurrenceItems: [] as { eventItemId: string; originalDate: string; isIncluded: boolean }[],
};

test('every item counts in every session by default; participant items use expectedParticipants', () => {
  const r = BudgetCalculator.calculateEventBudget(base);
  assert.equal(r.subtotalPerSessionDefault, 20_000);
  assert.equal(r.eventTotal, 40_000);
  assert.equal(r.sessionCount, 2);
});

test('an excluded (item, date) pair is left out of that session only', () => {
  const r = BudgetCalculator.calculateEventBudget({
    ...base,
    plannedOccurrenceItems: [{ eventItemId: 'b', originalDate: '2026-01-16', isIncluded: false }],
  });
  assert.equal(r.sessionTotals['2026-01-09'], 20_000);
  assert.equal(r.sessionTotals['2026-01-16'], 10_000);
  assert.equal(r.eventTotal, 30_000);
});

test('skipped sessions are not in `sessions`, so they cost nothing', () => {
  const r = BudgetCalculator.calculateEventBudget({ ...base, sessions: [{ originalDate: '2026-01-09' }] });
  assert.equal(r.eventTotal, 20_000);
});
