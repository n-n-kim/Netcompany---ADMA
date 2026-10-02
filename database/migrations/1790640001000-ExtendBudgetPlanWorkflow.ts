import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ExtendBudgetPlanWorkflow1790640001000
  implements MigrationInterface
{
  name = 'ExtendBudgetPlanWorkflow1790640001000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "budget_plan"
        ADD COLUMN "plan_type" character varying(16) NOT NULL DEFAULT 'ANNUAL',
        ADD COLUMN "start_date" date,
        ADD COLUMN "end_date" date,
        ADD COLUMN "reviewed_by" uuid,
        ADD COLUMN "reviewed_at" TIMESTAMP WITH TIME ZONE,
        ADD COLUMN "review_comment" text,
        ADD CONSTRAINT "CHK_budget_plan_type"
          CHECK ("plan_type" IN ('ANNUAL', 'AD_HOC')),
        ADD CONSTRAINT "CHK_budget_plan_period"
          CHECK ("start_date" IS NULL OR "end_date" IS NULL OR "end_date" >= "start_date"),
        ADD CONSTRAINT "FK_budget_plan_reviewed_by" FOREIGN KEY ("reviewed_by")
          REFERENCES "user"("id") ON DELETE RESTRICT
    `);

    await queryRunner.query(`
      CREATE TABLE "budget_plan_group" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "budget_plan_id" uuid NOT NULL,
        "name" character varying(160) NOT NULL,
        "type" character varying(24) NOT NULL,
        "schedule_type" character varying(24),
        "start_date" date,
        "end_date" date,
        "participants" integer,
        "description" text,
        "sort_order" integer NOT NULL DEFAULT 0,
        "subtotal" numeric(18,0) NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_budget_plan_group" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_budget_plan_group_type"
          CHECK ("type" IN ('EVENT', 'CLUB_USAGE')),
        CONSTRAINT "CHK_budget_plan_group_schedule"
          CHECK ("schedule_type" IS NULL OR "schedule_type" IN ('ONE_TIME', 'WEEKLY', 'MONTHLY')),
        CONSTRAINT "CHK_budget_plan_group_dates"
          CHECK ("start_date" IS NULL OR "end_date" IS NULL OR "end_date" >= "start_date"),
        CONSTRAINT "CHK_budget_plan_group_participants"
          CHECK ("participants" IS NULL OR "participants" > 0),
        CONSTRAINT "CHK_budget_plan_group_subtotal"
          CHECK ("subtotal" >= 0),
        CONSTRAINT "FK_budget_plan_group_plan" FOREIGN KEY ("budget_plan_id")
          REFERENCES "budget_plan"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_budget_plan_group_plan_order"
      ON "budget_plan_group" ("budget_plan_id", "sort_order")
    `);

    await queryRunner.query(`
      CREATE TABLE "budget_plan_item" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "group_id" uuid NOT NULL,
        "name" character varying(160) NOT NULL,
        "category" character varying(100) NOT NULL,
        "unit" character varying(40) NOT NULL,
        "unit_price" numeric(18,0) NOT NULL,
        "quantity" numeric(12,2) NOT NULL,
        "occurrences" integer NOT NULL DEFAULT 1,
        "participants" integer,
        "active_months" integer[] NOT NULL DEFAULT '{}',
        "monthly_allocations" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "notes" text,
        "line_total" numeric(18,0) NOT NULL,
        "sort_order" integer NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_budget_plan_item" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_budget_plan_item_unit_price" CHECK ("unit_price" > 0),
        CONSTRAINT "CHK_budget_plan_item_quantity" CHECK ("quantity" > 0),
        CONSTRAINT "CHK_budget_plan_item_occurrences" CHECK ("occurrences" > 0),
        CONSTRAINT "CHK_budget_plan_item_participants"
          CHECK ("participants" IS NULL OR "participants" > 0),
        CONSTRAINT "CHK_budget_plan_item_line_total" CHECK ("line_total" > 0),
        CONSTRAINT "CHK_budget_plan_item_months"
          CHECK ("active_months" <@ ARRAY[1,2,3,4,5,6,7,8,9,10,11,12]),
        CONSTRAINT "FK_budget_plan_item_group" FOREIGN KEY ("group_id")
          REFERENCES "budget_plan_group"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_budget_plan_item_group_order"
      ON "budget_plan_item" ("group_id", "sort_order")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "budget_plan_item"');
    await queryRunner.query('DROP TABLE "budget_plan_group"');
    await queryRunner.query(
      'ALTER TABLE "budget_plan" DROP CONSTRAINT "FK_budget_plan_reviewed_by"',
    );
    await queryRunner.query(
      'ALTER TABLE "budget_plan" DROP CONSTRAINT "CHK_budget_plan_period"',
    );
    await queryRunner.query(
      'ALTER TABLE "budget_plan" DROP CONSTRAINT "CHK_budget_plan_type"',
    );
    await queryRunner.query(`
      ALTER TABLE "budget_plan"
        DROP COLUMN "review_comment",
        DROP COLUMN "reviewed_at",
        DROP COLUMN "reviewed_by",
        DROP COLUMN "end_date",
        DROP COLUMN "start_date",
        DROP COLUMN "plan_type"
    `);
  }
}
