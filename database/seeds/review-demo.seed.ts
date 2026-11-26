import type { EntityManager } from "typeorm";

type ReviewDemoInput = {
  planId: string;
  fiscalYearId: string;
  clubId: string;
  clubCode: string;
  clubName: string;
  clubIndex: number;
  ownerId: string;
  chairmanId: string;
  fiscalYear: number;
};

type SnapshotRecord = Record<string, unknown>;

/**
 * Creates one complete planning plan and one deliberately different review state per club.
 * Together the five demo clubs cover the full approval/adjustment workflow:
 *
 * BAD  -> first submission waiting for review
 * FBL  -> first submission partially reviewed
 * MUS  -> approved baseline plus an adjustment currently in review
 * PHO  -> change requested, ready for the club owner to edit and resubmit
 * GAM  -> approved baseline, ready for the club owner to create a new adjustment
 */
export async function seedReviewDemo(manager: EntityManager, input: ReviewDemoInput): Promise<void> {
  const date = `${input.fiscalYear}-${String(3 + input.clubIndex).padStart(2, "0")}-15`;
  const eventNames = [
    "Annual Badminton Tournament",
    "Inter-company Football Cup",
    "Annual Music Showcase",
    "Photography Exhibition",
    "Gaming Championship",
  ];
  const locations = [
    "District Sports Hall",
    "Netcompany Football Field",
    "Netcompany Auditorium",
    "Creative Studio",
    "Netcompany Gaming Arena",
  ];
  const now = new Date().toISOString();

  const [event] = await manager.query(
    `INSERT INTO event (budget_plan_id, title, description, location, expected_participants, frequency,
      start_date, end_date, start_time, end_time, approval_state, created_by)
     VALUES ($1,$2,$3,$4,$5,'ONCE',$6,$6,'08:00','17:00','DRAFT',$7)
     RETURNING id`,
    [
      input.planId,
      `${eventNames[input.clubIndex]} ${input.fiscalYear}`,
      `${input.clubName} annual event submitted for FY${input.fiscalYear} budget approval.`,
      locations[input.clubIndex],
      60 + input.clubIndex * 20,
      date,
      input.ownerId,
    ],
  );
  const [venueCategory] = await manager.query(
    `INSERT INTO item_category (event_id, name, sort_order) VALUES ($1, 'Venue & Operations', 1) RETURNING id`,
    [event.id],
  );
  const [equipmentCategory] = await manager.query(
    `INSERT INTO item_category (event_id, name, sort_order) VALUES ($1, 'Equipment', 2) RETURNING id`,
    [event.id],
  );
  const [occurrence] = await manager.query(
    `INSERT INTO occurrence (event_id, occurrence_date, start_time, end_time, source, status)
     VALUES ($1,$2,'08:00','17:00','MANUAL','PLANNED') RETURNING id`,
    [event.id, date],
  );

  const venuePrice = 18000000 + input.clubIndex * 2000000;
  const equipmentPrice = 4500000 + input.clubIndex * 500000;
  const annualPrice = 3000000 + input.clubIndex * 500000;
  const [venueItem] = await manager.query(
    `INSERT INTO item (event_id, category_id, code, name, description, unit, unit_price, quantity_mode, quantity, approval_state)
     VALUES ($1,$2,$3,$4,$5,'service',$6,'FIXED',1,'DRAFT') RETURNING id`,
    [
      event.id,
      venueCategory.id,
      `${input.clubCode}-VENUE`,
      `${input.clubName} venue rental`,
      "Venue, utilities and on-site support for the event.",
      venuePrice,
    ],
  );
  const [equipmentItem] = await manager.query(
    `INSERT INTO item (event_id, category_id, code, name, description, unit, unit_price, quantity_mode, quantity, approval_state)
     VALUES ($1,$2,$3,$4,$5,'set',$6,'FIXED',2,'DRAFT') RETURNING id`,
    [
      event.id,
      equipmentCategory.id,
      `${input.clubCode}-EQUIP`,
      `${input.clubName} event equipment`,
      "Reusable equipment required by the event team.",
      equipmentPrice,
    ],
  );
  const [venueSelection] = await manager.query(
    `INSERT INTO item_selection (item_id, occurrence_id) VALUES ($1,$2) RETURNING id`,
    [venueItem.id, occurrence.id],
  );
  const [equipmentSelection] = await manager.query(
    `INSERT INTO item_selection (item_id, occurrence_id) VALUES ($1,$2) RETURNING id`,
    [equipmentItem.id, occurrence.id],
  );
  const [annual] = await manager.query(
    `INSERT INTO annual_purchase_item (budget_plan_id, code, name, description, unit, unit_price, quantity, expected_month, approval_state)
     VALUES ($1,$2,$3,$4,'item',$5,1,2,'DRAFT') RETURNING id`,
    [
      input.planId,
      `${input.clubCode}-ANNUAL`,
      `${input.clubName} annual shared equipment`,
      "Club-level equipment used across multiple activities.",
      annualPrice,
    ],
  );

  const eventTotal = venuePrice + equipmentPrice * 2;
  const grandTotal = eventTotal + annualPrice;
  const baseSnapshot: SnapshotRecord = {
    plan: { id: input.planId, code: `BP-${input.fiscalYear}-${input.clubCode}`, clubId: input.clubId, fiscalYearId: input.fiscalYearId },
    vendors: [],
    categories: [
      baseRow(venueCategory.id, now, { eventId: event.id, name: "Venue & Operations", sortOrder: 1 }),
      baseRow(equipmentCategory.id, now, { eventId: event.id, name: "Equipment", sortOrder: 2 }),
    ],
    events: [
      baseRow(event.id, now, {
        budgetPlanId: input.planId,
        title: `${eventNames[input.clubIndex]} ${input.fiscalYear}`,
        description: `${input.clubName} annual event submitted for FY${input.fiscalYear} budget approval.`,
        location: locations[input.clubIndex],
        expectedParticipants: 60 + input.clubIndex * 20,
        frequency: "ONCE",
        recurrenceRule: null,
        startDate: date,
        endDate: date,
        startTime: "08:00:00",
        endTime: "17:00:00",
        timezone: "Asia/Ho_Chi_Minh",
        approvalState: "DRAFT",
        createdById: input.ownerId,
        occurrences: [
          timestampRow(occurrence.id, now, {
            eventId: event.id,
            occurrenceDate: date,
            startTime: "08:00:00",
            endTime: "17:00:00",
            source: "MANUAL",
            status: "PLANNED",
            note: null,
          }),
        ],
        agendaItems: [],
        assignments: [],
        items: [
          snapshotItem({
            id: venueItem.id,
            now,
            eventId: event.id,
            categoryId: venueCategory.id,
            code: `${input.clubCode}-VENUE`,
            name: `${input.clubName} venue rental`,
            description: "Venue, utilities and on-site support for the event.",
            unit: "service",
            unitPrice: venuePrice,
            quantity: 1,
            selectionId: venueSelection.id,
            occurrenceId: occurrence.id,
            lineTotal: venuePrice,
          }),
          snapshotItem({
            id: equipmentItem.id,
            now,
            eventId: event.id,
            categoryId: equipmentCategory.id,
            code: `${input.clubCode}-EQUIP`,
            name: `${input.clubName} event equipment`,
            description: "Reusable equipment required by the event team.",
            unit: "set",
            unitPrice: equipmentPrice,
            quantity: 2,
            selectionId: equipmentSelection.id,
            occurrenceId: occurrence.id,
            lineTotal: equipmentPrice * 2,
          }),
        ],
        total: eventTotal,
      }),
    ],
    annualPurchases: [
      baseRow(annual.id, now, {
        budgetPlanId: input.planId,
        vendorId: null,
        code: `${input.clubCode}-ANNUAL`,
        name: `${input.clubName} annual shared equipment`,
        description: "Club-level equipment used across multiple activities.",
        unit: "item",
        unitPrice: annualPrice,
        quantity: 1,
        expectedMonth: 2,
        approvalState: "DRAFT",
      }),
    ],
    totals: {
      eventsTotal: eventTotal,
      annualTotal: annualPrice,
      grandTotal,
      byEvent: { [event.id]: eventTotal },
      byCategory: { [venueCategory.id]: venuePrice, [equipmentCategory.id]: equipmentPrice * 2 },
      byItem: { [venueItem.id]: venuePrice, [equipmentItem.id]: equipmentPrice * 2 },
    },
  };

  if (input.clubCode === "MUS") {
    await seedAdjustmentCase(manager, input, baseSnapshot, {
      eventId: event.id,
      venueItemId: venueItem.id,
      equipmentItemId: equipmentItem.id,
      annualId: annual.id,
      venuePrice,
      grandTotal,
    });
    return;
  }

  const status = input.clubCode === "BAD" ? "PENDING" : input.clubCode === "FBL" ? "IN_REVIEW" : input.clubCode === "PHO" ? "CHANGES_REQUESTED" : "APPROVED";
  const [submission] = await insertSubmission(manager, {
    planId: input.planId,
    sequenceNo: 1,
    submitType: "ORIGIN",
    status,
    baseSubmissionId: null,
    snapshot: baseSnapshot,
    snapshotTotal: grandTotal,
    deltaTotal: null,
    clubNote: "Initial annual budget plan for review.",
    ownerId: input.ownerId,
    chairmanId: status === "PENDING" ? null : input.chairmanId,
    closed: status === "CHANGES_REQUESTED" || status === "APPROVED",
    decisionNote: status === "CHANGES_REQUESTED" ? "Please revise the equipment quotation before resubmitting." : status === "APPROVED" ? "Approved for the planning year." : null,
  });

  if (status === "IN_REVIEW") {
    await insertDecision(manager, submission.id, "EVENT", event.id, null, "APPROVED", null, input.chairmanId);
    await insertDecision(manager, submission.id, "ITEM", venueItem.id, null, "APPROVED", null, input.chairmanId);
    const [requested] = await insertDecision(
      manager,
      submission.id,
      "ITEM",
      equipmentItem.id,
      "unitPrice",
      "CHANGE_REQUESTED",
      "Please attach a comparable quotation and confirm whether this equipment can be reused.",
      input.chairmanId,
    );
    await manager.query(
      `INSERT INTO review_comment (submission_id, review_item_id, author_id, body) VALUES ($1,$2,$3,$4)`,
      [submission.id, requested.id, input.ownerId, "We are checking the supplier quotation and will update this item."],
    );
  }

  if (status === "CHANGES_REQUESTED") {
    await insertDecision(manager, submission.id, "EVENT", event.id, null, "APPROVED", null, input.chairmanId);
    await insertDecision(manager, submission.id, "ITEM", venueItem.id, null, "APPROVED", null, input.chairmanId);
    const [requested] = await insertDecision(
      manager,
      submission.id,
      "ITEM",
      equipmentItem.id,
      "unitPrice",
      "CHANGE_REQUESTED",
      "The equipment price is above the benchmark. Please revise it and explain the new amount.",
      input.chairmanId,
    );
    await insertDecision(manager, submission.id, "ANNUAL_PURCHASE_ITEM", annual.id, null, "APPROVED", null, input.chairmanId);
    await manager.query(
      `INSERT INTO review_comment (submission_id, review_item_id, author_id, body) VALUES ($1,$2,$3,$4)`,
      [submission.id, requested.id, input.chairmanId, "Only this item needs revision; approved objects will carry over automatically."],
    );
  }

  if (status === "APPROVED") {
    await approveAll(manager, submission.id, input.chairmanId, event.id, venueItem.id, equipmentItem.id, annual.id);
    await manager.query(`UPDATE event SET approval_state = 'APPROVED' WHERE id = $1`, [event.id]);
    await manager.query(`UPDATE item SET approval_state = 'APPROVED' WHERE id IN ($1,$2)`, [venueItem.id, equipmentItem.id]);
    await manager.query(`UPDATE annual_purchase_item SET approval_state = 'APPROVED' WHERE id = $1`, [annual.id]);
  }

  const planStatus = status === "CHANGES_REQUESTED" ? "CHANGES_REQUESTED" : status === "APPROVED" ? "APPROVED" : "SUBMITTED";
  await manager.query(
    `UPDATE budget_plan
       SET status = $2, latest_submission_id = $3,
           approved_submission_id = $4, approved_total = $5
     WHERE id = $1`,
    [input.planId, planStatus, submission.id, status === "APPROVED" ? submission.id : null, status === "APPROVED" ? grandTotal : null],
  );
}

async function seedAdjustmentCase(
  manager: EntityManager,
  input: ReviewDemoInput,
  baseSnapshot: SnapshotRecord,
  ids: { eventId: string; venueItemId: string; equipmentItemId: string; annualId: string; venuePrice: number; grandTotal: number },
): Promise<void> {
  const [baseline] = await insertSubmission(manager, {
    planId: input.planId,
    sequenceNo: 1,
    submitType: "ORIGIN",
    status: "APPROVED",
    baseSubmissionId: null,
    snapshot: baseSnapshot,
    snapshotTotal: ids.grandTotal,
    deltaTotal: null,
    clubNote: "Initial annual budget plan.",
    ownerId: input.ownerId,
    chairmanId: input.chairmanId,
    closed: true,
    decisionNote: "Initial plan approved.",
  });
  const baseDecisions = await approveAll(
    manager,
    baseline.id,
    input.chairmanId,
    ids.eventId,
    ids.venueItemId,
    ids.equipmentItemId,
    ids.annualId,
  );

  const increasedPrice = ids.venuePrice + 2500000;
  const currentSnapshot = structuredClone(baseSnapshot) as any;
  currentSnapshot.events[0].items[0].unitPrice = increasedPrice;
  currentSnapshot.events[0].items[0].lineTotal = increasedPrice;
  currentSnapshot.events[0].items[0].approvalState = "MODIFIED";
  currentSnapshot.events[0].total += 2500000;
  currentSnapshot.totals.eventsTotal += 2500000;
  currentSnapshot.totals.grandTotal += 2500000;
  currentSnapshot.totals.byEvent[ids.eventId] += 2500000;
  currentSnapshot.totals.byCategory[currentSnapshot.events[0].items[0].categoryId] += 2500000;
  currentSnapshot.totals.byItem[ids.venueItemId] += 2500000;

  await manager.query(`UPDATE event SET approval_state = 'APPROVED' WHERE id = $1`, [ids.eventId]);
  await manager.query(`UPDATE item SET approval_state = 'APPROVED' WHERE id IN ($1,$2)`, [ids.venueItemId, ids.equipmentItemId]);
  await manager.query(`UPDATE item SET unit_price = $2, approval_state = 'MODIFIED' WHERE id = $1`, [ids.venueItemId, increasedPrice]);
  await manager.query(`UPDATE annual_purchase_item SET approval_state = 'APPROVED' WHERE id = $1`, [ids.annualId]);

  const [adjustment] = await insertSubmission(manager, {
    planId: input.planId,
    sequenceNo: 2,
    submitType: "ADDITION",
    status: "IN_REVIEW",
    baseSubmissionId: baseline.id,
    snapshot: currentSnapshot,
    snapshotTotal: ids.grandTotal + 2500000,
    deltaTotal: 2500000,
    clubNote: "Venue quotation increased because the final booking includes sound and lighting support.",
    ownerId: input.ownerId,
    chairmanId: input.chairmanId,
    closed: false,
    decisionNote: null,
  });

  for (const decision of baseDecisions.filter((d) => d.targetId !== ids.venueItemId)) {
    await manager.query(
      `INSERT INTO review_item (submission_id, target_type, target_id, field_name, decision, carried_from_id, decided_by, decided_at)
       VALUES ($1,$2,$3,NULL,'APPROVED',$4,$5,now())`,
      [adjustment.id, decision.targetType, decision.targetId, decision.id, input.chairmanId],
    );
  }
  await manager.query(
    `INSERT INTO review_comment (submission_id, author_id, body) VALUES ($1,$2,$3), ($1,$4,$5)`,
    [
      adjustment.id,
      input.ownerId,
      "This adjustment changes only the venue item; all other approved objects remain unchanged.",
      input.chairmanId,
      "The unchanged approvals were carried into this review round automatically.",
    ],
  );
  await manager.query(
    `UPDATE budget_plan
       SET status = 'APPROVED', has_pending_adjustment = true, latest_submission_id = $2,
           approved_submission_id = $3, approved_total = $4
     WHERE id = $1`,
    [input.planId, adjustment.id, baseline.id, ids.grandTotal],
  );
}

async function insertSubmission(
  manager: EntityManager,
  input: {
    planId: string;
    sequenceNo: number;
    submitType: string;
    status: string;
    baseSubmissionId: string | null;
    snapshot: SnapshotRecord;
    snapshotTotal: number;
    deltaTotal: number | null;
    clubNote: string | null;
    ownerId: string;
    chairmanId: string | null;
    closed: boolean;
    decisionNote: string | null;
  },
): Promise<Array<{ id: string }>> {
  return manager.query(
    `INSERT INTO review_submission (budget_plan_id, sequence_no, submit_type, status, base_submission_id,
       snapshot, snapshot_total, delta_total, club_note, submitted_by, reviewed_by, reviewed_at, decision_note)
     VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
    [
      input.planId,
      input.sequenceNo,
      input.submitType,
      input.status,
      input.baseSubmissionId,
      JSON.stringify(input.snapshot),
      input.snapshotTotal,
      input.deltaTotal,
      input.clubNote,
      input.ownerId,
      input.chairmanId,
      input.closed ? new Date() : null,
      input.decisionNote,
    ],
  );
}

async function insertDecision(
  manager: EntityManager,
  submissionId: string,
  targetType: string,
  targetId: string,
  fieldName: string | null,
  decision: string,
  comment: string | null,
  chairmanId: string,
): Promise<Array<{ id: string; targetType: string; targetId: string }>> {
  const rows = await manager.query(
    `INSERT INTO review_item (submission_id, target_type, target_id, field_name, decision, comment, decided_by, decided_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,now()) RETURNING id`,
    [submissionId, targetType, targetId, fieldName, decision, comment, chairmanId],
  );
  return rows.map((row: { id: string }) => ({ ...row, targetType, targetId }));
}

async function approveAll(
  manager: EntityManager,
  submissionId: string,
  chairmanId: string,
  eventId: string,
  venueItemId: string,
  equipmentItemId: string,
  annualId: string,
): Promise<Array<{ id: string; targetType: string; targetId: string }>> {
  const decisions: Array<{ id: string; targetType: string; targetId: string }> = [];
  for (const [targetType, targetId] of [
    ["EVENT", eventId],
    ["ITEM", venueItemId],
    ["ITEM", equipmentItemId],
    ["ANNUAL_PURCHASE_ITEM", annualId],
  ] as const) {
    const [decision] = await insertDecision(manager, submissionId, targetType, targetId, null, "APPROVED", null, chairmanId);
    decisions.push(decision);
  }
  return decisions;
}

function baseRow(id: string, now: string, values: Record<string, unknown>): SnapshotRecord {
  return { id, ...values, createdAt: now, updatedAt: now, deletedAt: null };
}

function timestampRow(id: string, now: string, values: Record<string, unknown>): SnapshotRecord {
  return { id, ...values, createdAt: now, updatedAt: now };
}

function snapshotItem(input: {
  id: string;
  now: string;
  eventId: string;
  categoryId: string;
  code: string;
  name: string;
  description: string;
  unit: string;
  unitPrice: number;
  quantity: number;
  selectionId: string;
  occurrenceId: string;
  lineTotal: number;
}): SnapshotRecord {
  return baseRow(input.id, input.now, {
    eventId: input.eventId,
    categoryId: input.categoryId,
    vendorId: null,
    code: input.code,
    name: input.name,
    description: input.description,
    unit: input.unit,
    unitPrice: input.unitPrice,
    quantityMode: "FIXED",
    quantity: input.quantity,
    approvalState: "DRAFT",
    selections: [
      {
        id: input.selectionId,
        itemId: input.id,
        occurrenceId: input.occurrenceId,
        quantityOverride: null,
        createdAt: input.now,
      },
    ],
    lineTotal: input.lineTotal,
    sessionCount: 1,
  });
}
