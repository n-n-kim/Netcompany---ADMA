import { test } from 'node:test';
import assert from 'node:assert/strict';
import { itemBudgets, planBudget } from './budget';

const events = [{ id: 'e1', expectedParticipants: 20 }];
const occurrences = [
  { id: 'o1', eventId: 'e1', occurrenceDate: '2027-01-04', status: 'PLANNED' },
  { id: 'o2', eventId: 'e1', occurrenceDate: '2027-01-06', status: 'PLANNED' },
  { id: 'o3', eventId: 'e1', occurrenceDate: '2027-01-11', status: 'EXCLUDED' },
];
const items = [
  { id: 'i1', eventId: 'e1', categoryId: 'c1', unitPrice: 200000, quantity: 2, quantityMode: 'FIXED' },
  { id: 'i2', eventId: 'e1', categoryId: 'c2', unitPrice: 30000, quantity: 1, quantityMode: 'PER_PARTICIPANT' },
];
const selections = [
  { itemId: 'i1', occurrenceId: 'o1', quantityOverride: null },
  { itemId: 'i1', occurrenceId: 'o2', quantityOverride: 3 },
  { itemId: 'i1', occurrenceId: 'o3', quantityOverride: null }, // excluded date: not counted
  { itemId: 'i2', occurrenceId: 'o1', quantityOverride: null },
];

test('item line total = Σ selected counted occurrences', () => {
  const [i1, i2] = itemBudgets(events, occurrences, items, selections);
  assert.equal(i1.lineTotal, 200000 * 2 + 200000 * 3);
  assert.equal(i1.sessionCount, 2);
  assert.equal(i2.lineTotal, 30000 * 20);
});

test('plan budget adds annual purchases and groups by category', () => {
  const r = planBudget(events, occurrences, items, selections, [
    { id: 'a1', unitPrice: 50000, quantity: 4 },
  ]);
  assert.equal(r.eventsTotal, 1000000 + 600000);
  assert.equal(r.annualTotal, 200000);
  assert.equal(r.grandTotal, 1800000);
  assert.equal(r.byCategory.c1, 1000000);
  assert.equal(r.byCategory.c2, 600000); // annual purchases have no category
  assert.equal(r.byEvent.e1, 1600000);
});
