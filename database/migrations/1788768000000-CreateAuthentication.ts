import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAuthentication1788768000000 implements MigrationInterface {
  name = 'CreateAuthentication1788768000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE users (
      id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
      email varchar(254) NOT NULL UNIQUE CHECK (email = lower(trim(email))),
      name varchar(120) NOT NULL,
      password_hash text,
      google_subject varchar(255) UNIQUE,
      role varchar(32) NOT NULL DEFAULT 'contributor'
        CHECK (role IN ('system_admin','chairman','financial_controller','club_owner','contributor')),
      is_active boolean NOT NULL DEFAULT true,
      club_id uuid REFERENCES clubs(id) ON DELETE SET NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )`);
    await queryRunner.query(`CREATE TABLE auth_sessions (
      id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      refresh_hash varchar(64) NOT NULL,
      expires_at timestamptz NOT NULL,
      revoked_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now()
    )`);
    await queryRunner.query('CREATE INDEX "IDX_auth_sessions_user" ON auth_sessions(user_id)');
    await queryRunner.query('CREATE INDEX "IDX_auth_sessions_expiry" ON auth_sessions(expires_at)');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE auth_sessions');
    await queryRunner.query('DROP TABLE users');
  }
}
