import { MigrationInterface, QueryRunner } from 'typeorm';

/** Stored snapshots make periodic reports auditable and keep incomplete runs from publishing misleading totals. */
export class CreateReporting1725450000000 implements MigrationInterface {
  name = 'CreateReporting1725450000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE report_snapshot (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        key varchar(160) NOT NULL UNIQUE,
        fiscal_year_id uuid NOT NULL REFERENCES fiscal_year(id) ON DELETE CASCADE,
        club_id uuid REFERENCES club(id) ON DELETE CASCADE,
        period varchar(10) NOT NULL
          CHECK (period IN ('ANNUAL','Q1','Q2','Q3','Q4','M01','M02','M03','M04','M05','M06','M07','M08','M09','M10','M11','M12')),
        period_start date NOT NULL,
        period_end date NOT NULL,
        status varchar(20) NOT NULL
          CHECK (status IN ('GENERATED','INCOMPLETE')),
        data jsonb,
        failure_reason text,
        generated_by uuid REFERENCES "user"(id) ON DELETE SET NULL,
        generated_at timestamptz NOT NULL DEFAULT now(),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT chk_report_snapshot_range CHECK (period_start <= period_end),
        CONSTRAINT chk_report_snapshot_payload CHECK (
          (status = 'GENERATED' AND data IS NOT NULL AND failure_reason IS NULL)
          OR (status = 'INCOMPLETE' AND data IS NULL AND failure_reason IS NOT NULL)
        )
      );
      CREATE INDEX ix_report_snapshot_fiscal_year ON report_snapshot (fiscal_year_id, generated_at DESC);
      CREATE INDEX ix_report_snapshot_club ON report_snapshot (club_id, generated_at DESC);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS report_snapshot');
  }
}
