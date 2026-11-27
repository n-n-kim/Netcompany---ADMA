import { MigrationInterface, QueryRunner } from "typeorm";

/** review_comment.reply_to_id: a message can answer one earlier message of the same thread. */
export class ReviewCommentReplyTo1725440000000 implements MigrationInterface {
  name = "ReviewCommentReplyTo1725440000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE review_comment ADD COLUMN reply_to_id uuid REFERENCES review_comment(id) ON DELETE SET NULL;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE review_comment DROP COLUMN reply_to_id;`);
  }
}
