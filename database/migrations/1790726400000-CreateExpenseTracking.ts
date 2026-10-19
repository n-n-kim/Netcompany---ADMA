import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateExpenseTracking1790726400000 implements MigrationInterface {
  name = 'CreateExpenseTracking1790726400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "expense_invoice" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "budget_plan_id" uuid NOT NULL,
        "club_id" uuid NOT NULL,
        "submitted_by" uuid NOT NULL,
        "reviewed_by" uuid,
        "rejected_by" uuid,
        "invoice_number" character varying(80) NOT NULL,
        "invoice_date" date NOT NULL,
        "vendor_name" character varying(160) NOT NULL,
        "description" text,
        "total" numeric(18,2) NOT NULL DEFAULT 0,
        "status" character varying(32) NOT NULL DEFAULT 'DRAFT',
        "note" text,
        "rejection_reason" text,
        "submitted_at" TIMESTAMP WITH TIME ZONE,
        "approved_at" TIMESTAMP WITH TIME ZONE,
        "rejected_at" TIMESTAMP WITH TIME ZONE,
        "version" integer NOT NULL DEFAULT 1,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "PK_expense_invoice" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_expense_invoice_status" CHECK (
          "status" IN ('DRAFT', 'PENDING_REVIEW', 'APPROVED', 'REJECTED')
        ),
        CONSTRAINT "CHK_expense_invoice_total" CHECK ("total" >= 0),
        CONSTRAINT "CHK_expense_invoice_version" CHECK ("version" > 0),
        CONSTRAINT "FK_expense_invoice_plan" FOREIGN KEY ("budget_plan_id")
          REFERENCES "budget_plan"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_expense_invoice_club" FOREIGN KEY ("club_id")
          REFERENCES "club"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_expense_invoice_submitter" FOREIGN KEY ("submitted_by")
          REFERENCES "user"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_expense_invoice_reviewer" FOREIGN KEY ("reviewed_by")
          REFERENCES "user"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_expense_invoice_rejector" FOREIGN KEY ("rejected_by")
          REFERENCES "user"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      'CREATE UNIQUE INDEX "UQ_expense_invoice_club_number_ci" ON "expense_invoice" ("club_id", LOWER("invoice_number"))',
    );
    await queryRunner.query(
      'CREATE INDEX "IDX_expense_invoice_status_submitted" ON "expense_invoice" ("status", "submitted_at")',
    );
    await queryRunner.query(
      'CREATE INDEX "IDX_expense_invoice_club_date" ON "expense_invoice" ("club_id", "invoice_date")',
    );

    await queryRunner.query(`
      CREATE TABLE "expense_invoice_item" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "expense_invoice_id" uuid NOT NULL,
        "budget_plan_item_id" uuid,
        "description" character varying(240) NOT NULL,
        "category" character varying(100) NOT NULL,
        "actual_quantity" numeric(12,2) NOT NULL,
        "unit" character varying(40) NOT NULL,
        "actual_unit_price" numeric(18,2) NOT NULL,
        "actual_amount" numeric(18,2) NOT NULL,
        "sort_order" integer NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_expense_invoice_item" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_expense_item_quantity" CHECK ("actual_quantity" > 0),
        CONSTRAINT "CHK_expense_item_unit_price" CHECK ("actual_unit_price" >= 0),
        CONSTRAINT "CHK_expense_item_amount" CHECK ("actual_amount" >= 0),
        CONSTRAINT "FK_expense_item_invoice" FOREIGN KEY ("expense_invoice_id")
          REFERENCES "expense_invoice"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_expense_item_budget_item" FOREIGN KEY ("budget_plan_item_id")
          REFERENCES "budget_plan_item"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      'CREATE INDEX "IDX_expense_item_invoice" ON "expense_invoice_item" ("expense_invoice_id", "sort_order")',
    );
    await queryRunner.query(
      'CREATE INDEX "IDX_expense_item_budget_item" ON "expense_invoice_item" ("budget_plan_item_id")',
    );

    await queryRunner.query(`
      CREATE TABLE "expense_document" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "expense_invoice_id" uuid NOT NULL,
        "file_name" character varying(255) NOT NULL,
        "content_type" character varying(120) NOT NULL,
        "file_size" bigint NOT NULL,
        "storage_name" character varying(255) NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_expense_document" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_expense_document_size" CHECK ("file_size" > 0),
        CONSTRAINT "UQ_expense_document_storage" UNIQUE ("storage_name"),
        CONSTRAINT "FK_expense_document_invoice" FOREIGN KEY ("expense_invoice_id")
          REFERENCES "expense_invoice"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      'CREATE INDEX "IDX_expense_document_invoice" ON "expense_document" ("expense_invoice_id")',
    );

    await queryRunner.query(`
      CREATE TABLE "expense_history" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "expense_invoice_id" uuid NOT NULL,
        "actor_id" uuid NOT NULL,
        "actor_role" character varying(32) NOT NULL,
        "event_type" character varying(64) NOT NULL,
        "before_data" jsonb,
        "after_data" jsonb,
        "note" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_expense_history" PRIMARY KEY ("id"),
        CONSTRAINT "FK_expense_history_invoice" FOREIGN KEY ("expense_invoice_id")
          REFERENCES "expense_invoice"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_expense_history_actor" FOREIGN KEY ("actor_id")
          REFERENCES "user"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      'CREATE INDEX "IDX_expense_history_invoice_created" ON "expense_history" ("expense_invoice_id", "created_at")',
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "expense_history"');
    await queryRunner.query('DROP TABLE "expense_document"');
    await queryRunner.query('DROP TABLE "expense_invoice_item"');
    await queryRunner.query('DROP TABLE "expense_invoice"');
  }
}
