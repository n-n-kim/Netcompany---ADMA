import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { PlanSnapshot } from 'src/common/access/plan-data.service';
import { ReviewDecision } from './enums/review.enum';
import { carriableApprovals, reviewState, type ReviewItemLike } from './review-state';

const item = (id: string, unitPrice = 100) => ({
  id,
  eventId: 'e1',
  categoryId: 'c1',
  vendorId: null,
  code: id.toUpperCase(),
  name: `Item ${id}`,
  description: null,
  unit: 'item',
  unitPrice,
  quantityMode: 'FIXED',
  quantity: 1,
  approvalState: 'DRAFT',
  selections: [{ id: `s-${id}`, itemId: id, occurrenceId: 'o1', quantityOverride: null }],
  lineTotal: unitPrice,
  sessionCount: 1,
});

const snapshot = (unitPrice = 100): PlanSnapshot =>
  ({
    plan: { id: 'p1', code: 'BP-2027-BAD', clubId: 'c1', fiscalYearId: 'fy1' },
    vendors: [],
    categories: [],
    events: [
      {
        id: 'e1',
        budgetPlanId: 'p1',
        title: 'Annual event',
        description: null,
        location: 'Hall',
        expectedParticipants: 20,
        frequency: 'ONCE',
        recurrenceRule: null,
        startDate: '2027-03-15',
        endDate: '2027-03-15',
        startTime: '08:00:00',
        endTime: '17:00:00',
        timezone: 'Asia/Ho_Chi_Minh',
        approvalState: 'DRAFT',
        createdById: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
        occurrences: [
          {
            id: 'o1',
            eventId: 'e1',
            occurrenceDate: '2027-03-15',
            startTime: '08:00:00',
            endTime: '17:00:00',
            source: 'MANUAL',
            status: 'PLANNED',
            note: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
        agendaItems: [],
        assignments: [],
        items: [item('i1', unitPrice), item('i2')],
        total: unitPrice + 100,
      },
    ],
    annualPurchases: [
      {
        id: 'a1',
        budgetPlanId: 'p1',
        vendorId: null,
        code: 'A1',
        name: 'Annual equipment',
        description: null,
        unit: 'item',
        unitPrice: 50,
        quantity: 1,
        expectedMonth: 2,
        approvalState: 'DRAFT',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      },
    ],
    totals: {
      eventsTotal: unitPrice + 100,
      annualTotal: 50,
      grandTotal: unitPrice + 150,
      byEvent: { e1: unitPrice + 100 },
      byCategory: { c1: unitPrice + 100 },
      byItem: { i1: unitPrice, i2: 100 },
    },
  }) as unknown as PlanSnapshot;

const decision = (
  id: string,
  targetType: ReviewItemLike['targetType'],
  targetId: string,
  value: ReviewDecision,
  fieldName: string | null = null,
  carriedFromId: string | null = null,
): ReviewItemLike => ({ id, targetType, targetId, fieldName, decision: value, carriedFromId });

test('an original submission exposes every event, item and annual purchase as a review target', () => {
  const state = reviewState(snapshot(), null, []);

  assert.deepEqual(
    state.targets.map((target) => [target.targetType, target.targetId, target.decision]),
    [
      ['EVENT', 'e1', ReviewDecision.PENDING],
      ['ITEM', 'i1', ReviewDecision.PENDING],
      ['ITEM', 'i2', ReviewDecision.PENDING],
      ['ANNUAL_PURCHASE_ITEM', 'a1', ReviewDecision.PENDING],
    ],
  );
  assert.deepEqual(state.progress, { total: 4, decided: 0, approved: 0, changeRequested: 0, rejected: 0, pending: 4 });
});

test('a field-level change request takes precedence over an object approval', () => {
  const state = reviewState(snapshot(), null, [
    decision('r1', 'ITEM', 'i1', ReviewDecision.APPROVED),
    decision('r2', 'ITEM', 'i1', ReviewDecision.CHANGE_REQUESTED, 'unitPrice'),
  ]);

  const target = state.targets.find((row) => row.targetId === 'i1');
  assert.equal(target?.decision, ReviewDecision.CHANGE_REQUESTED);
  assert.deepEqual(target?.requestedFields, ['unitPrice']);
  assert.equal(state.progress.changeRequested, 1);
});

test('resubmission carries only approvals whose objects did not change', () => {
  const base = snapshot(100);
  const next = snapshot(150);
  const baseItems = [
    decision('r-event', 'EVENT', 'e1', ReviewDecision.APPROVED),
    decision('r-i1', 'ITEM', 'i1', ReviewDecision.APPROVED),
    decision('r-i2', 'ITEM', 'i2', ReviewDecision.APPROVED),
    decision('r-annual', 'ANNUAL_PURCHASE_ITEM', 'a1', ReviewDecision.APPROVED),
  ];

  const carried = carriableApprovals(next, base, baseItems);
  assert.deepEqual(
    carried.map((row) => row.id),
    ['r-event', 'r-i2', 'r-annual'],
  );

  const state = reviewState(
    next,
    base,
    carried.map((row) => ({ ...row, id: `copy-${row.id}`, carriedFromId: row.id })),
  );
  assert.equal(state.targets.find((row) => row.targetId === 'i1')?.decision, ReviewDecision.PENDING);
  assert.equal(state.targets.find((row) => row.targetId === 'i2')?.carried, true);
  assert.deepEqual(state.progress, { total: 4, decided: 3, approved: 3, changeRequested: 0, rejected: 0, pending: 1 });
});

test('an unresolved field request prevents an approval from carrying forward', () => {
  const same = snapshot();
  const baseItems = [
    decision('r-i1', 'ITEM', 'i1', ReviewDecision.APPROVED),
    decision('r-request', 'ITEM', 'i1', ReviewDecision.CHANGE_REQUESTED, 'unitPrice'),
  ];

  assert.deepEqual(carriableApprovals(same, same, baseItems), []);
});
