import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * item_category belongs to an event (not to the plan any more): an event's budget is split into
 * its own categories and every item sits in one of them. annual_purchase_item loses category_id.
 *
 * Existing data is kept: each (plan category, event) pair used by items becomes a category of that
 * event, and the items are moved to it. Plan categories no item uses are dropped.
 */
export class CategoryPerEvent1725410000000 implements MigrationInterface {
  name = "CategoryPerEvent1725410000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE annual_purchase_item DROP COLUMN IF EXISTS category_id;

      ALTER TABLE item_category ADD COLUMN event_id uuid, ADD COLUMN source_id uuid, ALTER COLUMN budget_plan_id DROP NOT NULL;

      INSERT INTO item_category (event_id, source_id, name, sort_order, created_at, updated_at)
      SELECT DISTINCT i.event_id, c.id, c.name, c.sort_order, now(), now()
      FROM item i JOIN item_category c ON c.id = i.category_id;

      UPDATE item i SET category_id = n.id
      FROM item_category n
      WHERE n.source_id = i.category_id AND n.event_id = i.event_id;

      DELETE FROM item_category WHERE event_id IS NULL;

      DROP INDEX IF EXISTS ux_item_category_name;
      ALTER TABLE item_category
        DROP COLUMN budget_plan_id,
        DROP COLUMN source_id,
        ALTER COLUMN event_id SET NOT NULL,
        ADD CONSTRAINT fk_item_category_event FOREIGN KEY (event_id) REFERENCES event(id) ON DELETE CASCADE;
      CREATE UNIQUE INDEX ux_item_category_name ON item_category (event_id, lower(name)) WHERE deleted_at IS NULL;
      CREATE INDEX ix_item_category_event ON item_category (event_id);

      -- an event deleted for good takes its categories and their items with it
      ALTER TABLE item DROP CONSTRAINT IF EXISTS item_category_id_fkey;
      ALTER TABLE item ADD CONSTRAINT item_category_id_fkey FOREIGN KEY (category_id) REFERENCES item_category(id) ON DELETE CASCADE;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE item_category ADD COLUMN budget_plan_id uuid;
      UPDATE item_category c SET budget_plan_id = e.budget_plan_id FROM event e WHERE e.id = c.event_id;
      DROP INDEX IF EXISTS ux_item_category_name;
      DROP INDEX IF EXISTS ix_item_category_event;
      ALTER TABLE item_category DROP CONSTRAINT IF EXISTS fk_item_category_event, DROP COLUMN event_id,
        ALTER COLUMN budget_plan_id SET NOT NULL,
        ADD CONSTRAINT item_category_budget_plan_id_fkey FOREIGN KEY (budget_plan_id) REFERENCES budget_plan(id) ON DELETE CASCADE;
      CREATE UNIQUE INDEX ux_item_category_name ON item_category (budget_plan_id, lower(name)) WHERE deleted_at IS NULL;
      ALTER TABLE annual_purchase_item ADD COLUMN category_id uuid REFERENCES item_category(id);
    `);
  }
}
