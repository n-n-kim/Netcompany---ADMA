import { hash } from 'bcryptjs';
import type { DataSource } from 'typeorm';

const USERS = [
  {
    email: 'chairman@net.com',
    name: 'Chairman',
    role: 'ADMIN',
    roleName: 'CHAIRMAN',
  },
  {
    email: 'club@net.com',
    name: 'Club Owner',
    role: 'MEMBER',
    roleName: 'CLUB_OWNER',
  },
  {
    email: 'contri@net.com',
    name: 'Contributor',
    role: 'MEMBER',
    roleName: 'CONTRIBUTOR',
  },
  {
    email: 'finan@net.com',
    name: 'Financial Controller',
    role: 'MEMBER',
    roleName: 'FINANCIAL_CONTROLLER',
  },
] as const;

const FISCAL_YEARS = [
  { year: 2023, status: 'PUBLISHED', deadlineMonth: 12, deadlineDay: 31 },
  { year: 2024, status: 'PUBLISHED', deadlineMonth: 12, deadlineDay: 31 },
  { year: 2025, status: 'PUBLISHED', deadlineMonth: 12, deadlineDay: 31 },
  { year: 2026, status: 'PUBLISHED', deadlineMonth: 12, deadlineDay: 31 },
  { year: 2027, status: 'DRAFT', deadlineMonth: 12, deadlineDay: 31 },
] as const;

export async function seedCoreReferenceData(
  dataSource: DataSource,
): Promise<{ users: number; fiscalYears: number }> {
  const passwordHash = await hash('123456', 10);

  await dataSource.transaction(async (manager) => {
    const clubRows = (await manager.query(
      `SELECT id FROM "club" WHERE code = 'BAD' LIMIT 1`,
    )) as Array<{ id: string }>;
    const clubId = clubRows[0]?.id;
    if (!clubId) {
      throw new Error('BAD club must be seeded before users');
    }

    for (const user of USERS) {
      await manager.query(
        `
          INSERT INTO "user"
            ("name", "email", "password", "role", "role_name", "club_id")
          VALUES ($1, $2, $3, $4, $5, $6)
          ON CONFLICT ("email") DO UPDATE SET
            "name" = EXCLUDED."name",
            "password" = EXCLUDED."password",
            "role" = EXCLUDED."role",
            "role_name" = EXCLUDED."role_name",
            "club_id" = EXCLUDED."club_id",
            "updated_at" = NOW()
        `,
        [
          user.name,
          user.email,
          passwordHash,
          user.role,
          user.roleName,
          clubId,
        ],
      );
    }

    for (const fiscalYear of FISCAL_YEARS) {
      await manager.query(
        `
          INSERT INTO "fiscal_year" (
            "title",
            "year",
            "status",
            "submission_open_date",
            "submission_deadline_date",
            "target_budget_pool",
            "started_date",
            "ended_date"
          )
          VALUES (
            $1,
            $2,
            $3,
            make_date($2 - 1, 10, 1)::timestamptz,
            make_date($2 - 1, $4, $5)::timestamptz,
            100000000,
            make_date($2, 1, 1)::timestamptz,
            make_date($2, 12, 31)::timestamptz
          )
          ON CONFLICT ("year") DO UPDATE SET
            "title" = EXCLUDED."title",
            "status" = EXCLUDED."status",
            "submission_open_date" = EXCLUDED."submission_open_date",
            "submission_deadline_date" = EXCLUDED."submission_deadline_date",
            "target_budget_pool" = EXCLUDED."target_budget_pool",
            "started_date" = EXCLUDED."started_date",
            "ended_date" = EXCLUDED."ended_date",
            "updated_at" = NOW()
        `,
        [
          `Fiscal Year ${fiscalYear.year}`,
          fiscalYear.year,
          fiscalYear.status,
          fiscalYear.deadlineMonth,
          fiscalYear.deadlineDay,
        ],
      );
    }
  });

  return { users: USERS.length, fiscalYears: FISCAL_YEARS.length };
}
