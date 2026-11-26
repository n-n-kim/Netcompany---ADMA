import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diffSnapshots } from './snapshot-diff';

const event = (patch: Record<string, unknown> = {}) => ({
  id: 'e1',
  title: 'Training',
  description: null,
  location: 'Hall A',
  expectedParticipants: 20,
  frequency: 'WEEKLY',
  recurrenceRule: { interval: 1, byWeekdays: [1] },
  startDate: '2027-01-04',
  endDate: '2027-01-31',
  startTime: '18:00:00',
  endTime: '20:00:00',
  timezone: 'Asia/Ho_Chi_Minh',
  occurrences: [{ id: 'o1', occurrenceDate: '2027-01-04', source: 'RULE', status: 'PLANNED', startTime: null, endTime: null }],
  agendaItems: [],
  assignments: [],
  items: [
    {
      id: 'i1',
      eventId: 'e1',
      categoryId: 'c1',
      vendorId: null,
      code: null,
      name: 'Court',
      description: null,
      unit: null,
      unitPrice: '200000.00',
      quantityMode: 'FIXED',
      quantity: 2,
      selections: [{ itemId: 'i1', occurrenceId: 'o1', quantityOverride: null }],
    },
  ],
  ...patch,
});
const snapshot = (events: unknown[], annualPurchases: unknown[] = []) =>
  ({ events, annualPurchases, vendors: [], categories: [], plan: {}, totals: {} }) as any;

test('first submission: everything is ADDED', () => {
  const changes = diffSnapshots(null, snapshot([event()]));
  assert.deepEqual(changes.map((c) => [c.targetType, c.change]), [['EVENT', 'ADDED'], ['ITEM', 'ADDED']]);
});

test('unchanged snapshot gives no change (numbers as strings vs numbers are equal)', () => {
  const next = event();
  (next.items[0] as any).unitPrice = 200000;
  assert.deepEqual(diffSnapshots(snapshot([event()]), snapshot([next])), []);
});

test('field and nested changes are reported per object', () => {
  const next = event({ title: 'Weekly training', agendaItems: [{ sortOrder: 0, title: 'Warm up' }] });
  (next.items[0] as any).quantity = 3;
  const changes = diffSnapshots(snapshot([event()]), snapshot([next]));
  assert.deepEqual(changes.find((c) => c.targetType === 'EVENT')?.fields, ['title', 'agendaItems']);
  assert.deepEqual(changes.find((c) => c.targetType === 'ITEM')?.fields, ['quantity']);
});

test('removed rows', () => {
  const changes = diffSnapshots(snapshot([event()], [{ id: 'a1', name: 'Racket' }]), snapshot([]));
  assert.deepEqual(changes.map((c) => [c.targetType, c.change]).sort(), [
    ['ANNUAL_PURCHASE_ITEM', 'REMOVED'],
    ['EVENT', 'REMOVED'],
    ['ITEM', 'REMOVED'],
  ]);
});
