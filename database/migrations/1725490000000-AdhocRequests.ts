import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Ad-hoc requests: during the operation year a club asks to add new events outside its annual plan.
 * - adhoc_request belongs to a club and to the fiscal year being operated (not to a budget plan).
 * - event: belongs either to a budget plan or to an ad-hoc request (exactly one).
 * - review_submission: a round of either a budget plan or an ad-hoc request (exactly one), so the
 *   whole review flow (review items, comments, change requests) is shared.
 */
export class AdhocRequests1725490000000 implements MigrationInterface {
  name = 'AdhocRequests1725490000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE adhoc_request (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        code varchar(40) NOT NULL,
        club_id uuid NOT NULL REFERENCES club(id),
        fiscal_year_id uuid NOT NULL REFERENCES fiscal_year(id),
        title varchar(200) NOT NULL,
        status varchar(20) NOT NULL DEFAULT 'DRAFT',
        latest_submission_id uuid NULL,
        approved_submission_id uuid NULL,
        approved_total numeric(18,2) NULL,
        created_by uuid NULL REFERENCES "user"(id) ON DELETE SET NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        deleted_at timestamptz NULL
      );
      CREATE UNIQUE INDEX ux_adhoc_request_code ON adhoc_request (code);
      CREATE INDEX ix_adhoc_request_club_year ON adhoc_request (club_id, fiscal_year_id);

      ALTER TABLE event ALTER COLUMN budget_plan_id DROP NOT NULL;
      ALTER TABLE event ADD COLUMN adhoc_request_id uuid NULL REFERENCES adhoc_request(id) ON DELETE CASCADE;
      ALTER TABLE event ADD CONSTRAINT ck_event_owner CHECK ((budget_plan_id IS NULL) <> (adhoc_request_id IS NULL));
      CREATE INDEX ix_event_adhoc_request ON event (adhoc_request_id);

      ALTER TABLE review_submission ALTER COLUMN budget_plan_id DROP NOT NULL;
      ALTER TABLE review_submission ADD COLUMN adhoc_request_id uuid NULL REFERENCES adhoc_request(id) ON DELETE CASCADE;
      ALTER TABLE review_submission ADD CONSTRAINT ck_review_submission_owner CHECK ((budget_plan_id IS NULL) <> (adhoc_request_id IS NULL));
      CREATE UNIQUE INDEX ux_review_submission_adhoc_seq ON review_submission (adhoc_request_id, sequence_no) WHERE adhoc_request_id IS NOT NULL;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM review_submission WHERE adhoc_request_id IS NOT NULL;
      DROP INDEX IF EXISTS ux_review_submission_adhoc_seq;
      ALTER TABLE review_submission DROP CONSTRAINT IF EXISTS ck_review_submission_owner;
      ALTER TABLE review_submission DROP COLUMN IF EXISTS adhoc_request_id;
      ALTER TABLE review_submission ALTER COLUMN budget_plan_id SET NOT NULL;

      DELETE FROM event WHERE adhoc_request_id IS NOT NULL;
      DROP INDEX IF EXISTS ix_event_adhoc_request;
      ALTER TABLE event DROP CONSTRAINT IF EXISTS ck_event_owner;
      ALTER TABLE event DROP COLUMN IF EXISTS adhoc_request_id;
      ALTER TABLE event ALTER COLUMN budget_plan_id SET NOT NULL;

      DROP TABLE IF EXISTS adhoc_request;
    `);
  }
}
