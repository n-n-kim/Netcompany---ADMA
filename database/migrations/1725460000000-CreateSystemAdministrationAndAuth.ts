import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateSystemAdministrationAndAuth1725460000000 implements MigrationInterface {
  name = 'CreateSystemAdministrationAndAuth1725460000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "user" DROP CONSTRAINT IF EXISTS user_role_name_check;
      ALTER TABLE "user" ADD CONSTRAINT user_role_name_check
        CHECK (role_name IN ('SYSTEM_ADMIN','CHAIRMAN','CLUB_OWNER','CONTRIBUTOR','FINANCIAL_CONTROLLER'));
      ALTER TABLE "user" ADD COLUMN is_active boolean NOT NULL DEFAULT true;
      ALTER TABLE "user" ADD COLUMN google_subject varchar(255);
      ALTER TABLE "user" ADD COLUMN password_reset_hash varchar(64);
      ALTER TABLE "user" ADD COLUMN password_reset_expires_at timestamptz;
      CREATE UNIQUE INDEX uq_user_google_subject ON "user" (google_subject) WHERE google_subject IS NOT NULL;

      CREATE TABLE auth_session (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
        refresh_hash varchar(64) NOT NULL,
        expires_at timestamptz NOT NULL,
        revoked_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX ix_auth_session_user ON auth_session(user_id);
      CREATE INDEX ix_auth_session_expiry ON auth_session(expires_at);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS auth_session;
      DROP INDEX IF EXISTS uq_user_google_subject;
      ALTER TABLE "user" DROP COLUMN IF EXISTS password_reset_expires_at;
      ALTER TABLE "user" DROP COLUMN IF EXISTS password_reset_hash;
      ALTER TABLE "user" DROP COLUMN IF EXISTS google_subject;
      ALTER TABLE "user" DROP COLUMN IF EXISTS is_active;
      ALTER TABLE "user" DROP CONSTRAINT IF EXISTS user_role_name_check;
      ALTER TABLE "user" ADD CONSTRAINT user_role_name_check
        CHECK (role_name IN ('CHAIRMAN','CLUB_OWNER','CONTRIBUTOR','FINANCIAL_CONTROLLER'));
    `);
  }
}
