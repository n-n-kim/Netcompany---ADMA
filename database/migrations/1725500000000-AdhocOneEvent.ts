import type { MigrationInterface, QueryRunner } from 'typeorm';

/** An ad-hoc request carries exactly one event. */
export class AdhocOneEvent1725500000000 implements MigrationInterface {
  name = 'AdhocOneEvent1725500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE UNIQUE INDEX ux_event_adhoc_request ON event (adhoc_request_id)
        WHERE adhoc_request_id IS NOT NULL AND deleted_at IS NULL;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS ux_event_adhoc_request;`);
  }
}
