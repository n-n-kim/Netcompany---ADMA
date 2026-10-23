import type { DataSource } from 'typeorm';

export async function seedExpenseReferenceData(dataSource: DataSource): Promise<void> {
  await dataSource.transaction(async (manager) => {
    // Remove the temporary unplanned demo invoice from the previous seed version.
    await manager.query(`
      DELETE FROM "expense_invoice"
      WHERE "id" = '20000000-0000-4000-8000-000000000001'
    `);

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
          'ANNUAL', '2026-01-01', '2026-12-31', 'VND', 'APPROVED', 13000000,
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
          ) VALUES ($1, 'Badminton Tournament', 'EVENT', 'Approved tournament equipment', 0, 13000000)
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
            "subtotal" = 13000000,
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

    await manager.query(
      `
        INSERT INTO "budget_plan_item" (
          "id", "group_id", "name", "category", "unit", "unit_price", "quantity",
          "occurrences", "active_months", "monthly_allocations", "line_total", "sort_order"
        )
        SELECT
          '10000000-0000-4000-8000-000000000004', $1, 'Tournament Medals', 'Awards',
          'sets', 2000000, 1, 1, '{}', '[]', 2000000, 2
        WHERE NOT EXISTS (
          SELECT 1
          FROM "budget_plan_item"
          WHERE "group_id" = $1 AND "name" = 'Tournament Medals'
        )
      `,
      [groupId],
    );
  });
}
