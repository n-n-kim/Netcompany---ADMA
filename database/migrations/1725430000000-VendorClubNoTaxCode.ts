import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * vendor: drop tax_code; add club_id = the club of the person who added it, so anyone of that club
 * (and the Chairman) can edit / delete the vendor. Existing rows take the club of their creator.
 */
export class VendorClubNoTaxCode1725430000000 implements MigrationInterface {
  name = "VendorClubNoTaxCode1725430000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE vendor DROP COLUMN IF EXISTS tax_code;
      ALTER TABLE vendor ADD COLUMN club_id uuid REFERENCES club(id) ON DELETE SET NULL;
      UPDATE vendor v SET club_id = u.club_id FROM "user" u WHERE u.id = v.created_by;
      CREATE INDEX ix_vendor_club ON vendor (club_id);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS ix_vendor_club;
      ALTER TABLE vendor DROP COLUMN club_id;
      ALTER TABLE vendor ADD COLUMN tax_code varchar(30);
    `);
  }
}
