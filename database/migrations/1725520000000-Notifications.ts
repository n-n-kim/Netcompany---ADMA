import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Personal notifications: each row belongs to one user, read or not for that account only. */
export class Notifications1725520000000 implements MigrationInterface {
  name = 'Notifications1725520000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE notification (
        id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        recipient_id  uuid NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
        type          varchar(30) NOT NULL,
        title         varchar(200) NOT NULL,
        body          text,
        link          varchar(300) NOT NULL,
        actor_id      uuid REFERENCES "user"(id) ON DELETE SET NULL,
        read_at       timestamptz,
        created_at    timestamptz NOT NULL DEFAULT now(),
        updated_at    timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX ix_notification_recipient ON notification (recipient_id, created_at DESC);
      CREATE INDEX ix_notification_unread ON notification (recipient_id) WHERE read_at IS NULL;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS notification;`);
  }
}
