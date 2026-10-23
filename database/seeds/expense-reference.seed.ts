import type { DataSource } from 'typeorm';

export async function seedExpenseReferenceData(dataSource: DataSource): Promise<void> {
  await dataSource.transaction(async (manager) => {
    // Remove the temporary unplanned demo invoice from the previous seed version.
    await manager.query(`
      DELETE FROM "expense_invoice"
      WHERE "id" = '20000000-0000-4000-8000-000000000001'
    `);

    const rows = (await manager.query(`
      SELECT c.id AS club_id, fy.id AS fiscal_year_id,
        owner.id AS user_id, reviewer.id AS reviewer_id
      FROM "club" c
      CROSS JOIN "fiscal_year" fy
      CROSS JOIN "user" owner
      CROSS JOIN "user" reviewer
      WHERE c.code = 'BAD'
        AND fy.year = 2026
        AND owner.email = 'club@net.com'
        AND reviewer.email = 'finan@net.com'
      LIMIT 1
    `)) as Array<{
      club_id: string;
      fiscal_year_id: string;
      user_id: string;
      reviewer_id: string;
    }>;
    const reference = rows[0];
    if (!reference) {
      throw new Error('Expense reference seed requires BAD club, FY 2026, club@net.com, and finan@net.com');
    }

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
          $3, $3, NOW(), $4, NOW()
        )
        ON CONFLICT ("club_id", "fiscal_year_id") DO UPDATE SET
          "title" = EXCLUDED."title",
          "status" = 'APPROVED',
          "total_planned_amount" = EXCLUDED."total_planned_amount",
          "reviewed_by" = EXCLUDED."reviewed_by",
          "reviewed_at" = EXCLUDED."reviewed_at",
          "updated_at" = NOW()
      `,
      [reference.fiscal_year_id, reference.club_id, reference.user_id, reference.reviewer_id],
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

    const plannedItems = (await manager.query(
      `
        SELECT "id", "name"
        FROM "budget_plan_item"
        WHERE "group_id" = $1
          AND "name" IN ('Shuttlecocks', 'Badminton Rackets')
      `,
      [groupId],
    )) as Array<{ id: string; name: string }>;
    const itemIds = new Map(plannedItems.map((item) => [item.name, item.id]));
    const shuttlecockItemId = itemIds.get('Shuttlecocks');
    const racketItemId = itemIds.get('Badminton Rackets');
    if (!shuttlecockItemId || !racketItemId) {
      throw new Error('Expense report demo requires Shuttlecocks and Badminton Rackets plan items');
    }

    const demoExpenses = [
      {
        invoiceId: '30000000-0000-4000-8000-000000000001',
        itemId: '30000000-0000-4000-8000-000000000011',
        invoiceNumber: 'DEMO-PACE-2026-01',
        invoiceDate: '2026-02-15',
        vendorName: 'Saigon Sports Supply',
        description: 'Tournament shuttlecocks',
        budgetPlanItemId: shuttlecockItemId,
        quantity: 50,
        unit: 'tubes',
        unitPrice: 10000,
        total: 500000,
      },
      {
        invoiceId: '30000000-0000-4000-8000-000000000002',
        itemId: '30000000-0000-4000-8000-000000000012',
        invoiceNumber: 'DEMO-PACE-2026-02',
        invoiceDate: '2026-04-15',
        vendorName: 'Vietnam Racket Store',
        description: 'Tournament badminton rackets',
        budgetPlanItemId: racketItemId,
        quantity: 2,
        unit: 'rackets',
        unitPrice: 1000000,
        total: 2000000,
      },
      {
        invoiceId: '30000000-0000-4000-8000-000000000003',
        itemId: '30000000-0000-4000-8000-000000000013',
        invoiceNumber: 'DEMO-PACE-2026-03',
        invoiceDate: '2026-06-15',
        vendorName: 'Vietnam Racket Store',
        description: 'Additional tournament badminton rackets',
        budgetPlanItemId: racketItemId,
        quantity: 3,
        unit: 'rackets',
        unitPrice: 1000000,
        total: 3000000,
      },
    ];

    for (const expense of demoExpenses) {
      await manager.query(
        `
          INSERT INTO "expense_invoice" (
            "id", "budget_plan_id", "club_id", "submitted_by", "reviewed_by",
            "invoice_number", "invoice_date", "vendor_name", "description", "total",
            "status", "submitted_at", "approved_at"
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8,
            'Approved historical expense for the spending pace demo', $9,
            'APPROVED', $7::date::timestamptz, ($7::date + interval '1 day')::timestamptz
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
            "status" = EXCLUDED."status",
            "submitted_at" = EXCLUDED."submitted_at",
            "approved_at" = EXCLUDED."approved_at",
            "updated_at" = NOW()
        `,
        [
          expense.invoiceId,
          planId,
          reference.club_id,
          reference.user_id,
          reference.reviewer_id,
          expense.invoiceNumber,
          expense.invoiceDate,
          expense.vendorName,
          expense.total,
        ],
      );

      await manager.query(
        `
          INSERT INTO "expense_invoice_item" (
            "id", "expense_invoice_id", "budget_plan_item_id", "description", "category",
            "actual_quantity", "unit", "actual_unit_price", "actual_amount", "sort_order"
          ) VALUES ($1, $2, $3, $4, 'Equipment', $5, $6, $7, $8, 0)
          ON CONFLICT ("id") DO UPDATE SET
            "expense_invoice_id" = EXCLUDED."expense_invoice_id",
            "budget_plan_item_id" = EXCLUDED."budget_plan_item_id",
            "description" = EXCLUDED."description",
            "category" = EXCLUDED."category",
            "actual_quantity" = EXCLUDED."actual_quantity",
            "unit" = EXCLUDED."unit",
            "actual_unit_price" = EXCLUDED."actual_unit_price",
            "actual_amount" = EXCLUDED."actual_amount",
            "sort_order" = EXCLUDED."sort_order",
            "updated_at" = NOW()
        `,
        [
          expense.itemId,
          expense.invoiceId,
          expense.budgetPlanItemId,
          expense.description,
          expense.quantity,
          expense.unit,
          expense.unitPrice,
          expense.total,
        ],
      );
    }
  });
}
