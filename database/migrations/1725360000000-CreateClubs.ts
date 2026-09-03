import type { MigrationInterface, QueryRunner } from "typeorm";

export class CreateClubs1725360000000 implements MigrationInterface {
  name = "CreateClubs1725360000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
    await queryRunner.query(
      'CREATE TYPE "public"."club_status_enum" AS ENUM(\'ACTIVE\', \'INACTIVE\')',
    );
    await queryRunner.query(`
      CREATE TABLE "clubs" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "name" character varying(120) NOT NULL,
        "code" character varying(12) NOT NULL,
        "description" text,
        "member_count" integer NOT NULL DEFAULT 0,
        "status" "public"."club_status_enum" NOT NULL DEFAULT 'ACTIVE',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_clubs" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_clubs_code" UNIQUE ("code"),
        CONSTRAINT "CHK_clubs_code_uppercase" CHECK ("code" = UPPER("code")),
        CONSTRAINT "CHK_clubs_member_count_nonnegative" CHECK ("member_count" >= 0)
      )
    `);
    await queryRunner.query(
      'CREATE UNIQUE INDEX "UQ_clubs_name_case_insensitive" ON "clubs" (LOWER("name"))',
    );
    await queryRunner.query(
      'CREATE INDEX "IDX_clubs_status" ON "clubs" ("status")',
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX "public"."IDX_clubs_status"');
    await queryRunner.query(
      'DROP INDEX "public"."UQ_clubs_name_case_insensitive"',
    );
    await queryRunner.query('DROP TABLE "clubs"');
    await queryRunner.query('DROP TYPE "public"."club_status_enum"');
  }
}
