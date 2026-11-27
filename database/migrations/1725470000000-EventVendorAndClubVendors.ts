import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * 1. A vendor belongs to the club that added it (club_id); only that club sees and changes it.
 *    Vendors added by the board (club_id NULL) stay shared by every club.
 *    A club vendor already used by another club's plan gets a copy for that club, and the
 *    other club's items / annual purchases are moved to the copy, so nobody loses a vendor.
 *    The name is unique per club instead of system wide.
 * 2. event_vendor: the vendors chosen for an event (Event Info, section 5). Items of the event
 *    pick their vendor among them. Filled from the vendors the event's items use today.
 */
export class EventVendorAndClubVendors1725470000000 implements MigrationInterface {
  name = 'EventVendorAndClubVendors1725470000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS ux_vendor_name;
      CREATE UNIQUE INDEX ux_vendor_club_name
        ON vendor (COALESCE(club_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(name))
        WHERE deleted_at IS NULL;

      CREATE TEMP TABLE vendor_copy AS
        SELECT DISTINCT u.vendor_id, u.club_id, gen_random_uuid() AS new_id
        FROM (
          SELECT i.vendor_id, bp.club_id
          FROM item i
          JOIN event e ON e.id = i.event_id
          JOIN budget_plan bp ON bp.id = e.budget_plan_id
          WHERE i.vendor_id IS NOT NULL
          UNION
          SELECT a.vendor_id, bp.club_id
          FROM annual_purchase_item a
          JOIN budget_plan bp ON bp.id = a.budget_plan_id
          WHERE a.vendor_id IS NOT NULL
        ) u
        JOIN vendor v ON v.id = u.vendor_id
        WHERE v.club_id IS NOT NULL AND v.club_id <> u.club_id;

      INSERT INTO vendor (id, name, contact_name, phone, email, note, club_id, created_by, created_at, updated_at, deleted_at)
        SELECT c.new_id, v.name, v.contact_name, v.phone, v.email, v.note, c.club_id, NULL, now(), now(), v.deleted_at
        FROM vendor_copy c
        JOIN vendor v ON v.id = c.vendor_id;

      UPDATE item i SET vendor_id = c.new_id
        FROM vendor_copy c, event e, budget_plan bp
        WHERE i.vendor_id = c.vendor_id AND e.id = i.event_id AND bp.id = e.budget_plan_id AND bp.club_id = c.club_id;

      UPDATE annual_purchase_item a SET vendor_id = c.new_id
        FROM vendor_copy c, budget_plan bp
        WHERE a.vendor_id = c.vendor_id AND bp.id = a.budget_plan_id AND bp.club_id = c.club_id;

      DROP TABLE vendor_copy;

      CREATE TABLE event_vendor (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        event_id uuid NOT NULL REFERENCES event(id) ON DELETE CASCADE,
        vendor_id uuid NOT NULL REFERENCES vendor(id),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT uq_event_vendor UNIQUE (event_id, vendor_id)
      );
      CREATE INDEX ix_event_vendor_vendor ON event_vendor (vendor_id);

      INSERT INTO event_vendor (event_id, vendor_id)
        SELECT DISTINCT i.event_id, i.vendor_id
        FROM item i
        WHERE i.vendor_id IS NOT NULL AND i.deleted_at IS NULL;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // The per-club copies are kept: merging them back could join vendors of different clubs.
    await queryRunner.query(`
      DROP TABLE IF EXISTS event_vendor;
      DROP INDEX IF EXISTS ux_vendor_club_name;
      CREATE UNIQUE INDEX ux_vendor_name ON vendor (lower(name)) WHERE deleted_at IS NULL;
    `);
  }
}
