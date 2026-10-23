import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * club, "user" and fiscal_year, as the backend entities define them.
 * They used to be created only by backend/src/seed.ts, so a fresh database could not run
 * CreateBudgetPlanTables (it references all three).
 */
export class CreateCoreTables1725370000000 implements MigrationInterface {
  name = "CreateCoreTables1725370000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE club (
          id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          name        varchar(255) NOT NULL,
          status      varchar(255) NOT NULL DEFAULT 'ACTIVE'
                      CHECK (status IN ('ACTIVE', 'INACTIVE')),
          created_at  timestamptz  NOT NULL DEFAULT now(),
          updated_at  timestamptz  NOT NULL DEFAULT now(),
          deleted_at  timestamptz
      );

      CREATE TABLE "user" (
          id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          name        varchar(255) NOT NULL,
          email       varchar(255) NOT NULL UNIQUE,
          password    varchar(255) NOT NULL,
          role_name   varchar(255)
                      CHECK (role_name IN ('CHAIRMAN', 'CLUB_OWNER', 'CONTRIBUTOR', 'FINANCIAL_CONTROLLER')),
          club_id     uuid REFERENCES club(id) ON DELETE SET NULL,
          created_at  timestamptz  NOT NULL DEFAULT now(),
          updated_at  timestamptz  NOT NULL DEFAULT now(),
          deleted_at  timestamptz
      );

      CREATE INDEX ix_user_club ON "user" (club_id);

      CREATE TABLE fiscal_year (
          id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          year                      int         NOT NULL UNIQUE,
          status                    varchar(255) NOT NULL DEFAULT 'DRAFT'
                                    CHECK (status IN ('DRAFT', 'PUBLISHED')),
          submission_open_date      timestamptz,
          submission_deadline_date  timestamptz,
          target_budget_pool        bigint      NOT NULL DEFAULT 0,
          started_date              timestamptz NOT NULL,
          ended_date                timestamptz NOT NULL,
          created_at                timestamptz NOT NULL DEFAULT now(),
          updated_at                timestamptz NOT NULL DEFAULT now(),
          deleted_at                timestamptz,
          CHECK (ended_date > started_date)
      );
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS fiscal_year CASCADE;
      DROP TABLE IF EXISTS "user" CASCADE;
      DROP TABLE IF EXISTS club CASCADE;
    `);
  }
}
