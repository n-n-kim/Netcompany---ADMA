import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateBudgetPlans1790640000000 implements MigrationInterface {
  name = 'CreateBudgetPlans1790640000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');

    // Align the original Clubs migration with the runtime entity names added by
    // the authentication/fiscal-year slice before creating Budget Plan FKs.
    await queryRunner.query('ALTER TABLE "clubs" RENAME TO "club"');
    await queryRunner.query(
      'ALTER TABLE "club" ADD COLUMN "deleted_at" TIMESTAMP WITH TIME ZONE',
    );

    await queryRunner.query(`
      CREATE TABLE "user" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "name" character varying(255) NOT NULL,
        "email" character varying(255) NOT NULL,
        "password" character varying(255) NOT NULL,
        "role" character varying(32) NOT NULL,
        "role_name" character varying(32),
        "club_id" uuid,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "PK_user" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_user_email" UNIQUE ("email"),
        CONSTRAINT "FK_user_club" FOREIGN KEY ("club_id")
          REFERENCES "club"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      'CREATE INDEX "IDX_user_role_club" ON "user" ("role_name", "club_id")',
    );

    await queryRunner.query(`
      CREATE TABLE "fiscal_year" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "title" character varying(255) NOT NULL,
        "year" integer NOT NULL,
        "status" character varying(32) NOT NULL DEFAULT 'INITIAL',
        "submission_open_date" TIMESTAMP WITH TIME ZONE,
        "submission_deadline_date" TIMESTAMP WITH TIME ZONE,
        "target_budget_pool" integer,
        "started_date" TIMESTAMP WITH TIME ZONE,
        "ended_date" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "PK_fiscal_year" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_fiscal_year_year" UNIQUE ("year")
      )
    `);
    await queryRunner.query(
      'CREATE INDEX "IDX_fiscal_year_status" ON "fiscal_year" ("status")',
    );

    await queryRunner.query(`
      CREATE TABLE "budget_plan" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "fiscal_year_id" uuid NOT NULL,
        "club_id" uuid NOT NULL,
        "title" character varying(255) NOT NULL,
        "description" text,
        "currency" character varying(3) NOT NULL DEFAULT 'VND',
        "status" character varying(32) NOT NULL DEFAULT 'DRAFT',
        "total_planned_amount" numeric(18,0) NOT NULL DEFAULT 0,
        "version" integer NOT NULL DEFAULT 1,
        "created_by" uuid NOT NULL,
        "submitted_by" uuid,
        "submitted_at" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "PK_budget_plan" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_budget_plan_club_fiscal_year" UNIQUE ("club_id", "fiscal_year_id"),
        CONSTRAINT "CHK_budget_plan_status" CHECK (
          "status" IN ('DRAFT', 'SUBMITTED', 'CHANGES_REQUESTED', 'APPROVED', 'REJECTED')
        ),
        CONSTRAINT "CHK_budget_plan_currency" CHECK ("currency" = 'VND'),
        CONSTRAINT "CHK_budget_plan_total_nonnegative" CHECK ("total_planned_amount" >= 0),
        CONSTRAINT "CHK_budget_plan_version_positive" CHECK ("version" > 0),
        CONSTRAINT "FK_budget_plan_fiscal_year" FOREIGN KEY ("fiscal_year_id")
          REFERENCES "fiscal_year"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_budget_plan_club" FOREIGN KEY ("club_id")
          REFERENCES "club"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_budget_plan_created_by" FOREIGN KEY ("created_by")
          REFERENCES "user"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_budget_plan_submitted_by" FOREIGN KEY ("submitted_by")
          REFERENCES "user"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_budget_plan_club_fiscal_status"
      ON "budget_plan" ("club_id", "fiscal_year_id", "status")
    `);

    await queryRunner.query(`
      CREATE TABLE "budget_plan_history" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "budget_plan_id" uuid NOT NULL,
        "actor_id" uuid NOT NULL,
        "actor_role" character varying(32) NOT NULL,
        "event_type" character varying(64) NOT NULL,
        "from_status" character varying(32),
        "to_status" character varying(32) NOT NULL,
        "after_data" jsonb NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_budget_plan_history" PRIMARY KEY ("id"),
        CONSTRAINT "FK_budget_plan_history_plan" FOREIGN KEY ("budget_plan_id")
          REFERENCES "budget_plan"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_budget_plan_history_actor" FOREIGN KEY ("actor_id")
          REFERENCES "user"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_budget_plan_history_plan_created"
      ON "budget_plan_history" ("budget_plan_id", "created_at")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "budget_plan_history"');
    await queryRunner.query('DROP TABLE "budget_plan"');
    await queryRunner.query('DROP TABLE "fiscal_year"');
    await queryRunner.query('DROP TABLE "user"');
    await queryRunner.query('ALTER TABLE "club" DROP COLUMN "deleted_at"');
    await queryRunner.query('ALTER TABLE "club" RENAME TO "clubs"');
  }
}
