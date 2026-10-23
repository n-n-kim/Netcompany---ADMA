import type { DataSource } from 'typeorm';

export async function seedExpenseReferenceData(dataSource: DataSource): Promise<void> {
  await dataSource.transaction(async (manager) => {
    const rows = (await manager.query(`
      SELECT c.id AS club_id, fy.id AS fiscal_year_id, u.id AS user_id
      FROM "club" c
      CROSS JOIN "fiscal_year" fy
      CROSS JOIN "user" u
      WHERE c.code = 'BAD'
        AND fy.year = 2026
        AND u.email = 'club@net.com'
      LIMIT 1
    `)) as Array<{ club_id: string; fiscal_year_id: string; user_id: string }>;
    const reference = rows[0];
    if (!reference) throw new Error('Expense reference seed requires BAD club, FY 2026, and club@net.com');

    await manager.query(
      `
        INSERT INTO "budget_plan" (
          "id", "fiscal_year_id", "club_id", "title", "description", "plan_type",
          "start_date", "end_date", "currency", "status", "total_planned_amount",
          "created_by", "submitted_by", "submitted_at", "reviewed_by", "reviewed_at"
        ) VALUES (
          '10000000-0000-4000-8000-000000000001', $1, $2,
          'Badminton Club Annual Budget 2026', 'Approved reference plan for Expense Tracking',
          'ANNUAL', '2026-01-01', '2026-12-31', 'VND', 'APPROVED', 11000000,
          $3, $3, NOW(), $3, NOW()
        )
        ON CONFLICT ("club_id", "fiscal_year_id") DO UPDATE SET
          "title" = EXCLUDED."title",
          "status" = 'APPROVED',
          "total_planned_amount" = EXCLUDED."total_planned_amount",
          "reviewed_by" = EXCLUDED."reviewed_by",
          "reviewed_at" = EXCLUDED."reviewed_at",
          "updated_at" = NOW()
      `,
      [reference.fiscal_year_id, reference.club_id, reference.user_id],
    );

    const planRows = (await manager.query(
      `SELECT id FROM "budget_plan" WHERE "club_id" = $1 AND "fiscal_year_id" = $2 LIMIT 1`,
      [reference.club_id, reference.fiscal_year_id],
    )) as Array<{ id: string }>;
    const planId = planRows[0].id;

    const groupRows = (await manager.query(
      `SELECT id FROM "budget_plan_group" WHERE "budget_plan_id" = $1 ORDER BY "sort_order" LIMIT 1`,
      [planId],
    )) as Array<{ id: string }>;
    let groupId = groupRows[0]?.id;
    if (!groupId) {
      const inserted = (await manager.query(
        `
          INSERT INTO "budget_plan_group" (
            "budget_plan_id", "name", "type", "description", "sort_order", "subtotal"
          ) VALUES ($1, 'Badminton Tournament', 'EVENT', 'Approved tournament equipment', 0, 11000000)
          RETURNING id
        `,
        [planId],
      )) as Array<{ id: string }>;
      groupId = inserted[0].id;
    }

    await manager.query(
      `
        UPDATE "budget_plan_group"
        SET "name" = 'Badminton Tournament',
            "type" = 'EVENT',
            "description" = 'Approved tournament equipment',
            "updated_at" = NOW()
        WHERE "id" = $1
      `,
      [groupId],
    );

    const itemCount = (await manager.query(
      `SELECT COUNT(*)::int AS count FROM "budget_plan_item" WHERE "group_id" = $1`,
      [groupId],
    )) as Array<{ count: number }>;
    if (Number(itemCount[0].count) === 0) {
      await manager.query(
        `
          INSERT INTO "budget_plan_item" (
            "group_id", "name", "category", "unit", "unit_price", "quantity",
            "occurrences", "active_months", "monthly_allocations", "line_total", "sort_order"
          ) VALUES
            ($1, 'Shuttlecocks', 'Equipment', 'tubes', 10000, 100, 1, '{}', '[]', 1000000, 0),
            ($1, 'Badminton Rackets', 'Equipment', 'rackets', 1000000, 10, 1, '{}', '[]', 10000000, 1)
        `,
        [groupId],
      );
    }

    const reviewerRows = (await manager.query(
      `SELECT id FROM "user" WHERE email = 'finan@net.com' LIMIT 1`,
    )) as Array<{ id: string }>;
    const reviewerId = reviewerRows[0]?.id;
    if (!reviewerId) throw new Error('Expense reference seed requires finan@net.com');

    await manager.query(
      `
        INSERT INTO "expense_invoice" (
          "id", "budget_plan_id", "club_id", "submitted_by", "reviewed_by",
          "invoice_number", "invoice_date", "vendor_name", "description", "total",
          "status", "note", "submitted_at", "approved_at", "version"
        ) VALUES (
          '20000000-0000-4000-8000-000000000001', $1, $2, $3, $4,
          'DEMO-UNPLANNED-2026-001', '2026-10-20', 'Saigon Print Studio',
          'Demo approved invoice containing an unplanned event item', 350000,
          'APPROVED', 'Demo data for the unplanned expense workflow',
          '2026-10-20 09:00:00+07', '2026-10-20 10:00:00+07', 1
        )
        ON CONFLICT ("id") DO UPDATE SET
          "budget_plan_id" = EXCLUDED."budget_plan_id",
          "club_id" = EXCLUDED."club_id",
          "submitted_by" = EXCLUDED."submitted_by",
          "reviewed_by" = EXCLUDED."reviewed_by",
          "invoice_number" = EXCLUDED."invoice_number",
          "invoice_date" = EXCLUDED."invoice_date",
          "vendor_name" = EXCLUDED."vendor_name",
          "description" = EXCLUDED."description",
          "total" = EXCLUDED."total",
          "status" = 'APPROVED',
          "note" = EXCLUDED."note",
          "submitted_at" = EXCLUDED."submitted_at",
          "approved_at" = EXCLUDED."approved_at",
          "updated_at" = NOW()
      `,
      [planId, reference.club_id, reference.user_id, reviewerId],
    );

    await manager.query(
      `
        INSERT INTO "expense_invoice_item" (
          "id", "expense_invoice_id", "budget_plan_item_id", "description", "category",
          "actual_quantity", "unit", "actual_unit_price", "actual_amount", "sort_order"
        ) VALUES (
          '20000000-0000-4000-8000-000000000002',
          '20000000-0000-4000-8000-000000000001',
          NULL, 'Tournament Banner Printing', 'Marketing', 1, 'service', 350000, 350000, 0
        )
        ON CONFLICT ("id") DO UPDATE SET
          "budget_plan_item_id" = NULL,
          "description" = EXCLUDED."description",
          "category" = EXCLUDED."category",
          "actual_quantity" = EXCLUDED."actual_quantity",
          "unit" = EXCLUDED."unit",
          "actual_unit_price" = EXCLUDED."actual_unit_price",
          "actual_amount" = EXCLUDED."actual_amount",
          "sort_order" = EXCLUDED."sort_order",
          "updated_at" = NOW()
      `,
    );
  });
}
