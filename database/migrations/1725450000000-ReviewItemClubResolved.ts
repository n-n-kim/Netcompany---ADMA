import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * review_item: the club can mark a change request as fixed on its side (to keep track before resubmitting).
 * It does not decide anything: the Chairman still reviews the next round.
 */
export class ReviewItemClubResolved1725450000000 implements MigrationInterface {
  name = "ReviewItemClubResolved1725450000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE review_item
        ADD COLUMN club_resolved_at timestamptz,
        ADD COLUMN club_resolved_by uuid REFERENCES "user"(id) ON DELETE SET NULL;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE review_item DROP COLUMN club_resolved_by, DROP COLUMN club_resolved_at;`);
  }
}
