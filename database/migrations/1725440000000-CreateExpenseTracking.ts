import { MigrationInterface, QueryRunner } from "typeorm";

/** Expense invoices are execution records against the approved planning model. */
export class CreateExpenseTracking1725440000000 implements MigrationInterface {
  name = "CreateExpenseTracking1725440000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE expense_invoice (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        budget_plan_id uuid NOT NULL REFERENCES budget_plan(id) ON DELETE RESTRICT,
        club_id uuid NOT NULL REFERENCES club(id) ON DELETE RESTRICT,
        submitted_by uuid NOT NULL REFERENCES "user"(id) ON DELETE RESTRICT,
        reviewed_by uuid REFERENCES "user"(id) ON DELETE SET NULL,
        invoice_number varchar(80) NOT NULL,
        invoice_date date NOT NULL,
        vendor_name varchar(200) NOT NULL,
        description text,
        note text,
        total numeric(18,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
        status varchar(20) NOT NULL DEFAULT 'DRAFT'
          CHECK (status IN ('DRAFT','PENDING_REVIEW','APPROVED','REJECTED')),
        version integer NOT NULL DEFAULT 1 CHECK (version > 0),
        submitted_at timestamptz,
        reviewed_at timestamptz,
        rejection_reason text,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        deleted_at timestamptz
      );
      CREATE UNIQUE INDEX uq_expense_invoice_club_number
        ON expense_invoice (club_id, lower(invoice_number)) WHERE deleted_at IS NULL;
      CREATE INDEX ix_expense_invoice_plan ON expense_invoice (budget_plan_id);
      CREATE INDEX ix_expense_invoice_club_status ON expense_invoice (club_id, status);

      CREATE TABLE expense_invoice_item (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        expense_invoice_id uuid NOT NULL REFERENCES expense_invoice(id) ON DELETE CASCADE,
        item_id uuid REFERENCES item(id) ON DELETE RESTRICT,
        annual_purchase_item_id uuid REFERENCES annual_purchase_item(id) ON DELETE RESTRICT,
        description varchar(250) NOT NULL,
        category_name varchar(150),
        actual_quantity numeric(12,2) NOT NULL CHECK (actual_quantity > 0),
        unit varchar(30),
        actual_unit_price numeric(18,2) NOT NULL CHECK (actual_unit_price >= 0),
        actual_amount numeric(18,2) NOT NULL CHECK (actual_amount >= 0),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        deleted_at timestamptz,
        CONSTRAINT chk_expense_item_single_plan_reference
          CHECK (NOT (item_id IS NOT NULL AND annual_purchase_item_id IS NOT NULL))
      );
      CREATE INDEX ix_expense_item_invoice ON expense_invoice_item (expense_invoice_id);
      CREATE INDEX ix_expense_item_item ON expense_invoice_item (item_id);

      CREATE TABLE expense_history (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        expense_invoice_id uuid NOT NULL REFERENCES expense_invoice(id) ON DELETE CASCADE,
        actor_id uuid NOT NULL REFERENCES "user"(id) ON DELETE RESTRICT,
        event_type varchar(30) NOT NULL,
        before_data jsonb,
        after_data jsonb,
        note text,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX ix_expense_history_invoice ON expense_history (expense_invoice_id, created_at);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS expense_history;
      DROP TABLE IF EXISTS expense_invoice_item;
      DROP TABLE IF EXISTS expense_invoice;
    `);
  }
}
