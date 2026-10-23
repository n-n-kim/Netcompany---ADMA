import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * A vendor belongs to a budget plan version (the plan's vendor list), no longer to one event.
 * Event items and annual purchase items pick a vendor from that list.
 *
 *  - vendor: event_id  →  budget_plan_version_id (+ lineage_id, kept across versions like the other rows)
 *  - event_item.vendor_id: plain FK to vendor (the "same version" rule is checked by the API)
 *  - annual_purchase_item: new vendor_id
 *
 * Existing vendors move to the version of the event they belonged to.
 */
export class MoveVendorToVersion1725390000000 implements MigrationInterface {
  name = "MoveVendorToVersion1725390000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE event_item DROP CONSTRAINT IF EXISTS fk_event_item_vendor_same_event;

      ALTER TABLE vendor
          ADD COLUMN budget_plan_version_id uuid,
          ADD COLUMN lineage_id uuid NOT NULL DEFAULT gen_random_uuid();

      UPDATE vendor v
         SET budget_plan_version_id = e.budget_plan_version_id
        FROM event e
       WHERE e.id = v.event_id;

      ALTER TABLE vendor
          ALTER COLUMN budget_plan_version_id SET NOT NULL,
          ADD CONSTRAINT fk_vendor_version
              FOREIGN KEY (budget_plan_version_id) REFERENCES budget_plan_version(id) ON DELETE CASCADE,
          ADD CONSTRAINT ux_vendor_version_lineage UNIQUE (budget_plan_version_id, lineage_id);

      -- dropping the column also drops its FK to event and the UNIQUE (id, event_id)
      ALTER TABLE vendor DROP COLUMN event_id;

      CREATE INDEX ix_vendor_version ON vendor (budget_plan_version_id);

      ALTER TABLE event_item
          ADD CONSTRAINT fk_event_item_vendor
              FOREIGN KEY (vendor_id) REFERENCES vendor(id) ON DELETE RESTRICT;

      ALTER TABLE annual_purchase_item
          ADD COLUMN vendor_id uuid,
          ADD CONSTRAINT fk_annual_purchase_vendor
              FOREIGN KEY (vendor_id) REFERENCES vendor(id) ON DELETE RESTRICT;
    `);
  }

  public async down(): Promise<void> {
    // A vendor of a version cannot be mapped back to a single event.
    throw new Error("MoveVendorToVersion cannot be reverted");
  }
}
