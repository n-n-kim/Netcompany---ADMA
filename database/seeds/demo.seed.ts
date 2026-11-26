import type { DataSource } from "typeorm";
import { hashSync } from "bcryptjs";
import { seedReviewDemo } from "./review-demo.seed";

/**
 * Demo data for the new planning model. WIPES every club / user / fiscal year / planning row first.
 *
 * - 5 clubs
 * - accounts for every role: 1 CHAIRMAN, 1 FINANCIAL_CONTROLLER, per club 1 CLUB_OWNER + 2 CONTRIBUTOR
 * - 2 fiscal years: current year = OPERATING, next year = PLANNING (published)
 *   (FY<N> is the budget of year N, planned during N-1)
 * - five complete planning-year plans covering pending, in-review, change-requested,
 *   approved and adjustment-review cases
 *
 * Every account uses DEMO_PASSWORD.
 */
export const DEMO_PASSWORD = "123456";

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
      TRUNCATE review_comment, review_item, review_submission, item_selection, item, annual_purchase_item,
        assignment, agenda_item, occurrence, event, item_category, vendor, budget_plan, fiscal_year, "user", club
      CASCADE;
    `);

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
    await m.query(
      `INSERT INTO fiscal_year (year, status, target_budget_pool, planning_open_date, planning_deadline_date, published_at, published_by)
       VALUES ($1, 'OPERATING', 2000000000, $2, $3, $4, $5)`,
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
      const [planningPlan] = await m.query(
        `INSERT INTO budget_plan (code, club_id, fiscal_year_id, status) VALUES ($1, $2, $3, 'DRAFT') RETURNING id`,
        [`BP-${next}-${club.code}`, row.id, planningYear.id],
      );
      await seedReviewDemo(m, {
        planId: planningPlan.id,
        fiscalYearId: planningYear.id,
        clubId: row.id,
        clubCode: club.code,
        clubName: club.name,
        clubIndex,
        ownerId,
        chairmanId: chairman.id,
        fiscalYear: next,
      });
    }
  });

  return accounts;
}
