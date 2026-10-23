/**
 * Seed script — chạy: npm run seed (sau khi đã chạy migration: npm run db:migrate ở thư mục gốc)
 *
 * - 1 Club: Badminton
 * - 5 Users (mật khẩu 123456):
 *     chairman@net.com (CHAIRMAN, không thuộc club)
 *     club@net.com     (CLUB_OWNER, Badminton)
 *     con1@net.com, con2@net.com, con3@net.com (CONTRIBUTOR, Badminton)
 * - 2 Fiscal Years: 2026 (PUBLISHED, đang chạy), 2027 (DRAFT)
 * - 1 Budget Plan + 1 Budget Plan Version (DRAFT) của Badminton cho fiscal year 2026
 *
 * Idempotent: chạy lại không tạo trùng. Schema do migration quản lý, script này chỉ ghi dữ liệu.
 */

import 'dotenv/config';
import { Client } from 'pg';
import { hash } from 'bcryptjs';

const DATABASE_URL = process.env.DATABASE_URL!;
const PASSWORD = '123456';

const USERS = [
  { email: 'chairman@net.com', name: 'Chairman', roleName: 'CHAIRMAN', inClub: false },
  { email: 'club@net.com', name: 'Club Owner', roleName: 'CLUB_OWNER', inClub: true },
  { email: 'con1@net.com', name: 'Contributor 1', roleName: 'CONTRIBUTOR', inClub: true },
  { email: 'con2@net.com', name: 'Contributor 2', roleName: 'CONTRIBUTOR', inClub: true },
  { email: 'con3@net.com', name: 'Contributor 3', roleName: 'CONTRIBUTOR', inClub: true },
];

// Fiscal year = calendar year (Asia/Ho_Chi_Minh). 2026 is the running year, so its submission window is
// kept open (until Dec 15 2026) to let a club owner try the whole flow; 2027 can still be published.
const FISCAL_YEARS = [
  { year: 2026, status: 'PUBLISHED', openAt: [2025, 10, 1], deadlineAt: [2026, 12, 15] },
  { year: 2027, status: 'DRAFT', openAt: [2026, 11, 1], deadlineAt: [2026, 12, 15] },
];

async function seed() {
  const client = new Client({
    connectionString: DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();
  console.log('✅ Connected to DB');

  try {
    await client.query('BEGIN');

    // ─── 1. CLUB ──────────────────────────────────────────────────────────────
    const existingClub = await client.query(`SELECT id FROM club WHERE name = 'Badminton' LIMIT 1`);
    const clubId: string =
      existingClub.rows[0]?.id ??
      (
        await client.query(
          `INSERT INTO club (name, status) VALUES ('Badminton', 'ACTIVE') RETURNING id`,
        )
      ).rows[0].id;
    console.log(`🏸 Club: Badminton (${clubId})`);

    // ─── 2. USERS ─────────────────────────────────────────────────────────────
    const hashedPassword = await hash(PASSWORD, 10);
    const userIds: Record<string, string> = {};
    for (const u of USERS) {
      const res = await client.query(
        `INSERT INTO "user" (name, email, password, role_name, club_id)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (email) DO UPDATE
           SET name = EXCLUDED.name,
               password = EXCLUDED.password,
               role_name = EXCLUDED.role_name,
               club_id = EXCLUDED.club_id,
               updated_at = now()
         RETURNING id`,
        [u.name, u.email, hashedPassword, u.roleName, u.inClub ? clubId : null],
      );
      userIds[u.email] = res.rows[0].id;
      console.log(`👤 ${u.email} (${u.roleName})`);
    }

    // ─── 3. FISCAL YEARS ──────────────────────────────────────────────────────
    const fiscalYearIds: Record<number, string> = {};
    for (const fy of FISCAL_YEARS) {
      const res = await client.query(
        `INSERT INTO fiscal_year (
           year, status, submission_open_date, submission_deadline_date,
           target_budget_pool, started_date, ended_date
         )
         VALUES (
           $1, $2,
           make_timestamptz($3, $4, $5, 0, 0, 0, 'Asia/Ho_Chi_Minh'),
           make_timestamptz($6, $7, $8, 23, 59, 59, 'Asia/Ho_Chi_Minh'),
           100000000,
           make_timestamptz($1, 1, 1, 0, 0, 0, 'Asia/Ho_Chi_Minh'),
           make_timestamptz($1, 12, 31, 23, 59, 59, 'Asia/Ho_Chi_Minh')
         )
         ON CONFLICT (year) DO UPDATE SET
           status = EXCLUDED.status,
           submission_open_date = EXCLUDED.submission_open_date,
           submission_deadline_date = EXCLUDED.submission_deadline_date,
           updated_at = now()
         RETURNING id`,
        [fy.year, fy.status, ...fy.openAt, ...fy.deadlineAt],
      );
      fiscalYearIds[fy.year] = res.rows[0].id;
      console.log(`📅 Fiscal year ${fy.year} (${fy.status})`);
    }

    // ─── 4. BUDGET PLAN + DRAFT VERSION (Badminton, FY2026) ───────────────────
    const owner = userIds['club@net.com'];
    const plan = await client.query(
      `INSERT INTO budget_plan (club_id, fiscal_year_id, owner_id, status, created_by)
       VALUES ($1, $2, $3, 'DRAFT', $3)
       ON CONFLICT (club_id, fiscal_year_id) DO UPDATE SET updated_at = now()
       RETURNING id`,
      [clubId, fiscalYearIds[2026], owner],
    );
    const planId: string = plan.rows[0].id;

    const hasVersion = await client.query(
      `SELECT 1 FROM budget_plan_version WHERE budget_plan_id = $1 LIMIT 1`,
      [planId],
    );
    if (!hasVersion.rowCount) {
      await client.query(
        `INSERT INTO budget_plan_version (budget_plan_id, version_no, status)
         VALUES ($1, 1, 'DRAFT')`,
        [planId],
      );
    }
    console.log(`📋 Budget plan ${planId} with its DRAFT version (Badminton, FY2026)`);

    await client.query('COMMIT');
    console.log('\n🎉 Seed completed successfully!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Seed failed, rolled back:', err);
    process.exit(1);
  } finally {
    await client.end();
  }
}

seed();
