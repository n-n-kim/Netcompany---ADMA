import type { DataSource } from "typeorm";
import { hashSync } from "bcryptjs";

/**
 * Demo data for the new planning model. WIPES every club / user / fiscal year / planning row first.
 *
 * - 5 clubs
 * - accounts for every role: 1 SYSTEM_ADMIN, 1 CHAIRMAN, 1 FINANCIAL_CONTROLLER, per club 1 CLUB_OWNER + 2 CONTRIBUTOR
 * - 2 fiscal years: current year = OPERATING, next year = PLANNING (published)
 *   (FY<N> is the budget of year N, planned during N-1)
 * - an OPERATING current-year plan with approved events/items and expense invoices
 * - an empty DRAFT budget plan per club for the planning year
 *
 * Every account uses DEMO_PASSWORD.
 */
export const DEMO_PASSWORD = "12345678";

const CLUBS = [
  { code: "BAD", name: "Badminton Club" },
  { code: "FBL", name: "Football Club" },
  { code: "MUS", name: "Music Club" },
  { code: "PHO", name: "Photography Club" },
  { code: "GAM", name: "Gaming Club" },
];

export interface DemoAccount {
  email: string;
  role: string;
  club: string | null;
}

function vnYear(): number {
  return Number(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric" }).format(new Date()));
}

export async function seedDemo(dataSource: DataSource): Promise<DemoAccount[]> {
  const accounts: DemoAccount[] = [];
  const password = hashSync(DEMO_PASSWORD, 10);
  const current = vnYear();
  const next = current + 1;

  await dataSource.transaction(async (m) => {
    await m.query(`
      TRUNCATE expense_history, expense_invoice_item, expense_invoice,
        review_comment, review_item, review_submission, item_selection, item, annual_purchase_item,
        assignment, agenda_item, occurrence, event, item_category, vendor, budget_plan, fiscal_year, "user", club
      CASCADE;
    `);

    await m.query(
      `INSERT INTO "user" (name, email, password, role_name) VALUES ($1, $2, $3, 'SYSTEM_ADMIN')`,
      ["System Administrator", "admin@net.com", password],
    );
    accounts.push({ email: "admin@net.com", role: "SYSTEM_ADMIN", club: null });

    const [chairman] = await m.query(
      `INSERT INTO "user" (name, email, password, role_name) VALUES ($1, $2, $3, 'CHAIRMAN') RETURNING id`,
      ["Chairman", "chairman@net.com", password],
    );
    accounts.push({ email: "chairman@net.com", role: "CHAIRMAN", club: null });
    await m.query(
      `INSERT INTO "user" (name, email, password, role_name) VALUES ($1, $2, $3, 'FINANCIAL_CONTROLLER')`,
      ["Financial Controller", "fc@net.com", password],
    );
    accounts.push({ email: "fc@net.com", role: "FINANCIAL_CONTROLLER", club: null });

    // current year: operating (its planning window was last year)
    const [operatingYear] = await m.query(
      `INSERT INTO fiscal_year (year, status, target_budget_pool, planning_open_date, planning_deadline_date, published_at, published_by)
       VALUES ($1, 'OPERATING', 2000000000, $2, $3, $4, $5) RETURNING id`,
      [current, `${current - 1}-10-01`, `${current - 1}-12-15`, `${current - 1}-10-01T09:00:00+07:00`, chairman.id],
    );
    // next year: planning, published so clubs can submit
    const [planningYear] = await m.query(
      `INSERT INTO fiscal_year (year, status, target_budget_pool, planning_open_date, planning_deadline_date, published_at, published_by)
       VALUES ($1, 'PLANNING', 2500000000, $2, $3, now(), $4) RETURNING id`,
      [next, `${current}-10-01`, `${current}-12-15`, chairman.id],
    );

    for (const [clubIndex, club] of CLUBS.entries()) {
      const [row] = await m.query(`INSERT INTO club (name, status) VALUES ($1, 'ACTIVE') RETURNING id`, [club.name]);
      const prefix = club.code.toLowerCase();
      const members = [
        { name: `${club.name} Owner`, email: `${prefix}.owner@net.com`, role: "CLUB_OWNER" },
        { name: `${club.name} Contributor 1`, email: `${prefix}.con1@net.com`, role: "CONTRIBUTOR" },
        { name: `${club.name} Contributor 2`, email: `${prefix}.con2@net.com`, role: "CONTRIBUTOR" },
      ];
      let ownerId = "";
      for (const member of members) {
        const [createdMember] = await m.query(
          `INSERT INTO "user" (name, email, password, role_name, club_id) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
          [member.name, member.email, password, member.role, row.id],
        );
        if (member.role === "CLUB_OWNER") ownerId = createdMember.id;
        accounts.push({ email: member.email, role: member.role, club: club.name });
      }

      // The execution baseline Expense Tracking reads. It deliberately uses the new Minh Lam
      // planning model (plan -> event/category/item -> occurrence/selection), not legacy tables.
      const plannedTotal = 42000000 + clubIndex * 5000000;
      const [operatingPlan] = await m.query(
        `INSERT INTO budget_plan (code, club_id, fiscal_year_id, status, approved_total)
         VALUES ($1, $2, $3, 'OPERATING', $4) RETURNING id`,
        [`BP-${current}-${club.code}`, row.id, operatingYear.id, plannedTotal],
      );
      const eventTitles = ["Annual Badminton Tournament", "Inter-company Football Cup", "Annual Music Showcase", "Photography Exhibition", "Gaming Championship"];
      const [event] = await m.query(
        `INSERT INTO event (budget_plan_id, title, description, location, expected_participants, frequency,
          start_date, end_date, start_time, end_time, approval_state, created_by)
         VALUES ($1, $2, $3, $4, $5, 'ONCE', $6, $6, '08:00', '17:00', 'APPROVED', $7) RETURNING id`,
        [operatingPlan.id, `${eventTitles[clubIndex]} ${current}`, `Approved ${club.name} event used by Expense Tracking.`, "Netcompany Campus", 60 + clubIndex * 10, `${current}-11-${String(10 + clubIndex).padStart(2, "0")}`, ownerId],
      );
      const [equipmentCategory] = await m.query(
        `INSERT INTO item_category (event_id, name, sort_order) VALUES ($1, 'Equipment', 1) RETURNING id`, [event.id],
      );
      const [operationsCategory] = await m.query(
        `INSERT INTO item_category (event_id, name, sort_order) VALUES ($1, 'Operations', 2) RETURNING id`, [event.id],
      );
      const [occurrence] = await m.query(
        `INSERT INTO occurrence (event_id, occurrence_date, start_time, end_time, source, status)
         VALUES ($1, $2, '08:00', '17:00', 'MANUAL', 'COMPLETED') RETURNING id`,
        [event.id, `${current}-11-${String(10 + clubIndex).padStart(2, "0")}`],
      );
      const [equipment] = await m.query(
        `INSERT INTO item (event_id, category_id, code, name, unit, unit_price, quantity_mode, quantity, approval_state)
         VALUES ($1, $2, $3, $4, 'item', $5, 'FIXED', 2, 'APPROVED') RETURNING id`,
        [event.id, equipmentCategory.id, `${club.code}-EQ`, `${club.name} event equipment`, 12000000 + clubIndex * 1000000],
      );
      const [operations] = await m.query(
        `INSERT INTO item (event_id, category_id, code, name, unit, unit_price, quantity_mode, quantity, approval_state)
         VALUES ($1, $2, $3, $4, 'service', $5, 'FIXED', 1, 'APPROVED') RETURNING id`,
        [event.id, operationsCategory.id, `${club.code}-OP`, `${club.name} venue and operations`, 18000000 + clubIndex * 3000000],
      );
      await m.query(`INSERT INTO item_selection (item_id, occurrence_id) VALUES ($1, $2), ($3, $2)`, [equipment.id, occurrence.id, operations.id]);

      // Three clubs have visible spending; Badminton also has a pending and an unplanned line
      // so Club Owner, Chairman and Financial Controller views can all be demonstrated.
      if (clubIndex < 3) {
        const spentEquipment = 9000000 + clubIndex * 1500000;
        const [approvedInvoice] = await m.query(
          `INSERT INTO expense_invoice (budget_plan_id, club_id, submitted_by, reviewed_by, invoice_number,
            invoice_date, vendor_name, description, total, status, submitted_at, reviewed_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'APPROVED',now(),now()) RETURNING id`,
          [operatingPlan.id, row.id, ownerId, chairman.id, `INV-${club.code}-${current}-001`, `${current}-11-${String(11 + clubIndex).padStart(2, "0")}`, `${club.name} Supplier`, "Approved execution invoice", spentEquipment],
        );
        await m.query(
          `INSERT INTO expense_invoice_item (expense_invoice_id, item_id, description, category_name, actual_quantity, unit, actual_unit_price, actual_amount)
           VALUES ($1,$2,$3,'Equipment',1,'item',$4,$4)`,
          [approvedInvoice.id, equipment.id, `${club.name} event equipment`, spentEquipment],
        );
        await m.query(
          `INSERT INTO expense_history (expense_invoice_id, actor_id, event_type, after_data, note)
           VALUES ($1,$2,'CREATED',$3,NULL), ($1,$2,'PENDING_REVIEW',$4,NULL), ($1,$5,'APPROVED',$6,NULL)`,
          [approvedInvoice.id, ownerId, JSON.stringify({ status: "DRAFT" }), JSON.stringify({ status: "PENDING_REVIEW" }), chairman.id, JSON.stringify({ status: "APPROVED" })],
        );
      }
      if (clubIndex === 0) {
        const [pendingInvoice] = await m.query(
          `INSERT INTO expense_invoice (budget_plan_id, club_id, submitted_by, invoice_number, invoice_date,
            vendor_name, description, total, status, submitted_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,2500000,'PENDING_REVIEW',now()) RETURNING id`,
          [operatingPlan.id, row.id, ownerId, `INV-${club.code}-${current}-002`, `${current}-11-18`, "Community Vendor", "Pending invoice with an unplanned item"],
        );
        await m.query(
          `INSERT INTO expense_invoice_item (expense_invoice_id, description, category_name, actual_quantity, unit, actual_unit_price, actual_amount)
           VALUES ($1,'Emergency event signage','Unplanned',1,'service',2500000,2500000)`, [pendingInvoice.id],
        );
        await m.query(
          `INSERT INTO expense_history (expense_invoice_id, actor_id, event_type, after_data)
           VALUES ($1,$2,'CREATED',$3), ($1,$2,'PENDING_REVIEW',$4)`,
          [pendingInvoice.id, ownerId, JSON.stringify({ status: "DRAFT" }), JSON.stringify({ status: "PENDING_REVIEW" })],
        );
      }

      await m.query(
        `INSERT INTO budget_plan (code, club_id, fiscal_year_id, status) VALUES ($1, $2, $3, 'DRAFT')`,
        [`BP-${next}-${club.code}`, row.id, planningYear.id],
      );
    }
  });

  return accounts;
}
