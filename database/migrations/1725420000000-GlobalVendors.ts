import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Vendors are shared by the whole system (not one list per plan any more).
 * Vendors with the same name (case-insensitive) are merged into the oldest one: items and
 * annual purchases are moved to it, the other rows are deleted. created_by records who added a vendor.
 */
export class GlobalVendors1725420000000 implements MigrationInterface {
  name = "GlobalVendors1725420000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TEMP TABLE vendor_merge AS
      SELECT v.id AS old_id, k.keep_id
      FROM vendor v
      JOIN (
        SELECT DISTINCT ON (lower(name)) lower(name) AS lname, id AS keep_id
        FROM vendor
        ORDER BY lower(name), deleted_at NULLS FIRST, created_at
      ) k ON k.lname = lower(v.name)
      WHERE v.id <> k.keep_id;

      UPDATE item i SET vendor_id = m.keep_id FROM vendor_merge m WHERE i.vendor_id = m.old_id;
      UPDATE annual_purchase_item a SET vendor_id = m.keep_id FROM vendor_merge m WHERE a.vendor_id = m.old_id;
      DELETE FROM vendor v USING vendor_merge m WHERE v.id = m.old_id;
      DROP TABLE vendor_merge;

      DROP INDEX IF EXISTS ux_vendor_name;
      ALTER TABLE vendor DROP COLUMN budget_plan_id;
      ALTER TABLE vendor ADD COLUMN created_by uuid REFERENCES "user"(id) ON DELETE SET NULL;
      CREATE UNIQUE INDEX ux_vendor_name ON vendor (lower(name)) WHERE deleted_at IS NULL;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Vendors cannot be split back per plan: they are attached to the first plan that uses them.
    await queryRunner.query(`
      DROP INDEX IF EXISTS ux_vendor_name;
      ALTER TABLE vendor DROP COLUMN created_by;
      ALTER TABLE vendor ADD COLUMN budget_plan_id uuid REFERENCES budget_plan(id) ON DELETE CASCADE;
      UPDATE vendor v SET budget_plan_id = (
        SELECT e.budget_plan_id FROM item i JOIN event e ON e.id = i.event_id WHERE i.vendor_id = v.id LIMIT 1
      );
      UPDATE vendor v SET budget_plan_id = (SELECT a.budget_plan_id FROM annual_purchase_item a WHERE a.vendor_id = v.id LIMIT 1)
      WHERE budget_plan_id IS NULL;
      DELETE FROM vendor WHERE budget_plan_id IS NULL;
      ALTER TABLE vendor ALTER COLUMN budget_plan_id SET NOT NULL;
      CREATE UNIQUE INDEX ux_vendor_name ON vendor (budget_plan_id, lower(name)) WHERE deleted_at IS NULL;
    `);
  }
}
