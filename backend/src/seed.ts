/**
 * Seed script — chạy: npm run seed
 *
 * - Tự tạo bảng nếu chưa có (idempotent)
 * - 1 Club: Badminton
 * - 4 Users: chairman@net.com, club@net.com, contri@net.com, finan@net.com
 * - 5 Fiscal Years: 2023 → 2027
 */

import 'dotenv/config';
import { Client } from 'pg';
import { hash } from 'bcryptjs';

const DATABASE_URL = process.env.DATABASE_URL!;

async function seed() {
  const client = new Client({
    connectionString: DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();
  console.log('✅ Connected to DB');

  try {
    await client.query('BEGIN');

    // ─── CREATE TABLES ───────────────────────────────────────────────────────────

    await client.query(`
      CREATE TABLE IF NOT EXISTS club (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name        VARCHAR(255) NOT NULL,
        status      VARCHAR(255) NOT NULL DEFAULT 'ACTIVE',
        created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
        updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
        deleted_at  TIMESTAMPTZ
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS "user" (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name        VARCHAR(255) NOT NULL,
        email       VARCHAR(255) NOT NULL UNIQUE,
        password    VARCHAR(255) NOT NULL,
        role        VARCHAR(255) NOT NULL,
        role_name   VARCHAR(255),
        club_id     UUID REFERENCES club(id) ON DELETE SET NULL,
        created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
        updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
        deleted_at  TIMESTAMPTZ
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS fiscal_year (
        id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        title                    VARCHAR(255) NOT NULL,
        year                     INTEGER NOT NULL,
        status                   VARCHAR(255) NOT NULL DEFAULT 'INITIAL',
        submission_open_date     TIMESTAMPTZ,
        submission_deadline_date TIMESTAMPTZ,
        target_budget_pool       INTEGER,
        started_date             TIMESTAMPTZ,
        ended_date               TIMESTAMPTZ,
        created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at               TIMESTAMPTZ
      )
    `);

    console.log('📋 Tables ensured.');

    // ─── 1. CLUB ────────────────────────────────────────────────────────────────
    const clubResult = await client.query(`
      INSERT INTO club (name, status)
      VALUES ('Badminton', 'ACTIVE')
      ON CONFLICT DO NOTHING
      RETURNING id, name
    `);

    let clubId: string | null = null;
    if (clubResult.rows[0]) {
      clubId = clubResult.rows[0].id;
      console.log(`🏸 Club created: ${clubResult.rows[0].name} (${clubId})`);
    } else {
      const existing = await client.query(`SELECT id FROM club WHERE name = 'Badminton' LIMIT 1`);
      clubId = existing.rows[0]?.id ?? null;
      console.log(`ℹ️  Club "Badminton" already exists (${clubId}), skipping.`);
    }

    // ─── 2. USERS ───────────────────────────────────────────────────────────────
    const hashedPassword = await hash('123456', 10);
    console.log('🔐 Password hashed.');

    const users = [
      { email: 'chairman@net.com', name: 'Chairman',    role: 'ADMIN',  roleName: 'CHAIRMAN'    },
      { email: 'club@net.com',     name: 'Club Owner',  role: 'MEMBER', roleName: 'CLUB_OWNER'  },
      { email: 'contri@net.com',   name: 'Contributor', role: 'MEMBER', roleName: 'CONTRIBUTOR' },
      { email: 'finan@net.com',    name: 'Financial',   role: 'MEMBER', roleName: 'CONTRIBUTOR' },
    ];

    for (const u of users) {
      const res = await client.query(
        `INSERT INTO "user" (name, email, password, role, role_name, club_id)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (email) DO UPDATE
           SET password   = EXCLUDED.password,
               role_name  = EXCLUDED.role_name,
               club_id    = EXCLUDED.club_id,
               updated_at = now()
         RETURNING email`,
        [u.name, u.email, hashedPassword, u.role, u.roleName, clubId],
      );
      console.log(`👤 User upserted: ${res.rows[0].email}`);
    }

    // ─── 3. FISCAL YEARS (2023 → 2027) ─────────────────────────────────────────
    const fiscalYears = [
      { year: 2023, title: 'Fiscal Year 2023', status: 'PUBLISHED' },
      { year: 2024, title: 'Fiscal Year 2024', status: 'PUBLISHED' },
      { year: 2025, title: 'Fiscal Year 2025', status: 'PUBLISHED' },
      { year: 2026, title: 'Fiscal Year 2026', status: 'INITIAL'   },
      { year: 2027, title: 'Fiscal Year 2027', status: 'INITIAL'   },
    ];

    for (const fy of fiscalYears) {
      const res = await client.query(
        `INSERT INTO fiscal_year (
           title, year, status,
           submission_open_date, submission_deadline_date,
           target_budget_pool, started_date, ended_date
         )
         VALUES (
           $1, $2, $3,
           make_date($2, 1, 1)::timestamptz,
           make_date($2, 6, 30)::timestamptz,
           100000000,
           make_date($2, 1, 1)::timestamptz,
           make_date($2, 12, 31)::timestamptz
         )
         ON CONFLICT DO NOTHING
         RETURNING year, title`,
        [fy.title, fy.year, fy.status],
      );
      if (res.rows[0]) {
        console.log(`📅 Fiscal year created: ${res.rows[0].title}`);
      } else {
        console.log(`ℹ️  Fiscal year ${fy.year} already exists, skipping.`);
      }
    }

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
