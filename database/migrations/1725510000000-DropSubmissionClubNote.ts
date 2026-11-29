import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Submitting no longer asks the club for a message. */
export class DropSubmissionClubNote1725510000000 implements MigrationInterface {
  name = 'DropSubmissionClubNote1725510000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE review_submission DROP COLUMN IF EXISTS club_note;`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE review_submission ADD COLUMN IF NOT EXISTS club_note text;`);
  }
}
