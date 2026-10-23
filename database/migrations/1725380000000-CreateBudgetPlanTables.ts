import type { MigrationInterface, QueryRunner } from "typeorm";

export class CreateBudgetPlanTables1725380000000 implements MigrationInterface {
  name = "CreateBudgetPlanTables1725380000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Drop old empty wireframe tables if they exist with obsolete structures
    await queryRunner.query(`
      DROP TABLE IF EXISTS "occurrence_item" CASCADE;
      DROP TABLE IF EXISTS "occurrence" CASCADE;
      DROP TABLE IF EXISTS "planned_occurrence_item" CASCADE;
      DROP TABLE IF EXISTS "event_item" CASCADE;
      DROP TABLE IF EXISTS "annual_purchase_item" CASCADE;
      DROP TABLE IF EXISTS "contributor_assignment" CASCADE;
      DROP TABLE IF EXISTS "assigned_contributor" CASCADE;
      DROP TABLE IF EXISTS "vendor" CASCADE;
      DROP TABLE IF EXISTS "agenda_item" CASCADE;
      DROP TABLE IF EXISTS "recurrence_exception" CASCADE;
      DROP TABLE IF EXISTS "recurrence_rule" CASCADE;
      DROP TABLE IF EXISTS "event" CASCADE;
      DROP TABLE IF EXISTS "event_identity" CASCADE;
      DROP TABLE IF EXISTS "event_lineage" CASCADE;
      DROP TABLE IF EXISTS "budget_ledger_record" CASCADE;
      DROP TABLE IF EXISTS "budget_plan_version" CASCADE;
      DROP TABLE IF EXISTS "budget_plan" CASCADE;
      DROP TABLE IF EXISTS "item_breakdown" CASCADE;
      DROP TABLE IF EXISTS "budget_category" CASCADE;
    `);

    // 1. item_breakdown
    await queryRunner.query(`
      CREATE TABLE item_breakdown (
          id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          name         varchar(100) NOT NULL,
          description  text,
          type         varchar(20)  NOT NULL CHECK (type IN ('EVENT', 'ANNUAL_PURCHASE')),
          sort_order   int          NOT NULL DEFAULT 0,
          is_active    boolean      NOT NULL DEFAULT true,
          created_at   timestamptz  NOT NULL DEFAULT now(),
          updated_at   timestamptz  NOT NULL DEFAULT now(),
          deleted_at   timestamptz,
          UNIQUE (type, name)
      );
    `);

    // 2. budget_plan
    await queryRunner.query(`
      CREATE TABLE budget_plan (
          id                           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          club_id                      uuid        NOT NULL REFERENCES club(id) ON DELETE RESTRICT,
          fiscal_year_id               uuid        NOT NULL REFERENCES fiscal_year(id) ON DELETE RESTRICT,
          owner_id                     uuid        REFERENCES "user"(id) ON DELETE RESTRICT,
          status                       varchar(20) NOT NULL DEFAULT 'DRAFT'
                                       CHECK (status IN ('DRAFT', 'SUBMITTED', 'CHANGES_REQUESTED',
                                                         'APPROVED', 'REJECTED')),
          latest_submitted_version_id  uuid,
          approved_version_id          uuid,
          created_by                   uuid        REFERENCES "user"(id) ON DELETE RESTRICT,
          created_at                   timestamptz NOT NULL DEFAULT now(),
          updated_at                   timestamptz NOT NULL DEFAULT now(),
          deleted_at                   timestamptz,
          UNIQUE (club_id, fiscal_year_id)
      );
    `);

    // 3. budget_plan_version
    await queryRunner.query(`
      CREATE TABLE budget_plan_version (
          id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          budget_plan_id     uuid        NOT NULL REFERENCES budget_plan(id) ON DELETE CASCADE,
          version_no         int         CHECK (version_no > 0),
          status             varchar(20) NOT NULL DEFAULT 'DRAFT'
                             CHECK (status IN ('DRAFT', 'SUBMITTED', 'CHANGES_REQUESTED',
                                               'APPROVED', 'REJECTED', 'SUPERSEDED')),
          parent_version_id  uuid        REFERENCES budget_plan_version(id) ON DELETE RESTRICT,
          submission_reason  varchar(30)
                             CHECK (submission_reason IN ('INITIAL', 'RESPONSE_TO_REQUEST',
                                                          'SELF_INITIATED')),
          change_summary     text,
          submitted_by       uuid        REFERENCES "user"(id) ON DELETE RESTRICT,
          submitted_at       timestamptz,
          created_at         timestamptz NOT NULL DEFAULT now(),
          updated_at         timestamptz NOT NULL DEFAULT now(),
          deleted_at         timestamptz,
          UNIQUE (budget_plan_id, version_no),
          -- A draft already has its version_no (the app numbers it when it is created).
          CHECK (
              (status = 'DRAFT' AND version_no IS NOT NULL AND submitted_at IS NULL)
              OR (status <> 'DRAFT' AND version_no IS NOT NULL
                  AND submitted_by IS NOT NULL AND submitted_at IS NOT NULL)
          )
      );

      CREATE UNIQUE INDEX ux_budget_plan_version_one_draft
          ON budget_plan_version (budget_plan_id) WHERE status = 'DRAFT';

      ALTER TABLE budget_plan
          ADD CONSTRAINT fk_budget_plan_latest_submitted_version
              FOREIGN KEY (latest_submitted_version_id)
              REFERENCES budget_plan_version(id) ON DELETE SET NULL,
          ADD CONSTRAINT fk_budget_plan_approved_version
              FOREIGN KEY (approved_version_id)
              REFERENCES budget_plan_version(id) ON DELETE RESTRICT;

      CREATE INDEX ix_budget_plan_fiscal_year ON budget_plan (fiscal_year_id);
    `);

    // 4. budget_ledger_record
    await queryRunner.query(`
      CREATE TABLE budget_ledger_record (
          id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          fiscal_year_id  uuid          NOT NULL REFERENCES fiscal_year(id) ON DELETE RESTRICT,
          club_id         uuid          REFERENCES club(id) ON DELETE RESTRICT,
          entry_type      varchar(20)   NOT NULL
                          CHECK (entry_type IN ('ALLOCATION', 'ADJUSTMENT', 'RELEASE')),
          source_type     varchar(30)   NOT NULL
                          CHECK (source_type IN ('BUDGET_PLAN_VERSION', 'AD_HOC_REQUEST')),
          source_id       uuid          NOT NULL,
          amount          numeric(15,2) NOT NULL,
          description     text,
          created_by      uuid          NOT NULL REFERENCES "user"(id) ON DELETE RESTRICT,
          created_at      timestamptz   NOT NULL DEFAULT now(),
          updated_at      timestamptz   NOT NULL DEFAULT now(),
          deleted_at      timestamptz
      );
    `);

    // 5. event_identity & event
    await queryRunner.query(`
      CREATE TABLE event_identity (
          id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          budget_plan_id  uuid        NOT NULL REFERENCES budget_plan(id) ON DELETE CASCADE,
          created_at      timestamptz NOT NULL DEFAULT now(),
          updated_at      timestamptz NOT NULL DEFAULT now(),
          deleted_at      timestamptz
      );

      CREATE TABLE event (
          id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          budget_plan_version_id  uuid         NOT NULL REFERENCES budget_plan_version(id) ON DELETE CASCADE,
          event_identity_id       uuid         NOT NULL REFERENCES event_identity(id) ON DELETE RESTRICT,
          title                   varchar(255) NOT NULL,
          description             text,
          avatar_url              varchar(1000),
          location                varchar(500) NOT NULL,
          expected_participants   int          NOT NULL CHECK (expected_participants > 0),
          sort_order              int          NOT NULL DEFAULT 0,
          created_at              timestamptz  NOT NULL DEFAULT now(),
          updated_at              timestamptz  NOT NULL DEFAULT now(),
          deleted_at              timestamptz,
          UNIQUE (budget_plan_version_id, event_identity_id)
      );

      CREATE INDEX ix_event_version  ON event (budget_plan_version_id);
      CREATE INDEX ix_event_identity ON event (event_identity_id);
    `);

    // 6. recurrence_rule & recurrence_exception
    await queryRunner.query(`
      CREATE TABLE recurrence_rule (
          id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          event_id                  uuid        NOT NULL UNIQUE REFERENCES event(id) ON DELETE CASCADE,
          frequency                 varchar(10) NOT NULL
                                    CHECK (frequency IN ('ONCE', 'DAILY', 'WEEKLY', 'MONTHLY')),
          "interval"                int         NOT NULL DEFAULT 1 CHECK ("interval" >= 1),
          by_weekday                smallint[],
          by_month_day              smallint[],
          active_from_month         smallint    CHECK (active_from_month BETWEEN 1 AND 12),
          active_to_month           smallint    CHECK (active_to_month BETWEEN 1 AND 12),
          series_start_date         date        NOT NULL,
          series_end_date           date        NOT NULL,
          session_start_time        time        NOT NULL,
          session_duration_minutes  int         NOT NULL CHECK (session_duration_minutes > 0),
          timezone                  varchar(50) NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
          occurrence_count          int         CHECK (occurrence_count >= 0),
          first_occurrence_at       timestamptz,
          last_occurrence_at        timestamptz,
          created_at                timestamptz NOT NULL DEFAULT now(),
          updated_at                timestamptz NOT NULL DEFAULT now(),
          deleted_at                timestamptz,
          CHECK (series_end_date >= series_start_date),
          CHECK (frequency <> 'ONCE'    OR series_start_date = series_end_date),
          CHECK (frequency <> 'WEEKLY'  OR coalesce(cardinality(by_weekday), 0) > 0),
          CHECK (frequency <> 'MONTHLY' OR coalesce(cardinality(by_month_day), 0) > 0),
          CHECK (by_weekday   IS NULL OR by_weekday   <@ ARRAY[1,2,3,4,5,6,7]::smallint[]),
          CHECK (by_month_day IS NULL OR (1 <= ALL (by_month_day) AND 31 >= ALL (by_month_day))),
          CHECK ((active_from_month IS NULL) = (active_to_month IS NULL))
      );

      CREATE TABLE recurrence_exception (
          id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          event_id                   uuid        NOT NULL REFERENCES event(id) ON DELETE CASCADE,
          original_date              date        NOT NULL,
          type                       varchar(15) NOT NULL CHECK (type IN ('SKIP', 'RESCHEDULE')),
          override_date              date,
          override_session_start_time time,
          override_duration_minutes  int         CHECK (override_duration_minutes > 0),
          created_at                 timestamptz NOT NULL DEFAULT now(),
          updated_at                 timestamptz NOT NULL DEFAULT now(),
          deleted_at                 timestamptz,
          UNIQUE (event_id, original_date),
          CHECK (
              (type = 'SKIP' AND override_date IS NULL AND override_session_start_time IS NULL
                             AND override_duration_minutes IS NULL)
              OR (type = 'RESCHEDULE' AND (override_date IS NOT NULL OR override_session_start_time IS NOT NULL
                                           OR override_duration_minutes IS NOT NULL))
          )
      );
    `);

    // 7. agenda_item, vendor, contributor_assignment
    await queryRunner.query(`
      CREATE TABLE agenda_item (
          id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          event_id              uuid         NOT NULL REFERENCES event(id) ON DELETE CASCADE,
          sort_order            int          NOT NULL DEFAULT 0,
          start_time            time         NOT NULL,
          end_time              time         NOT NULL,
          activity              varchar(255) NOT NULL,
          created_at            timestamptz  NOT NULL DEFAULT now(),
          updated_at            timestamptz  NOT NULL DEFAULT now(),
          deleted_at            timestamptz
      );

      CREATE TABLE vendor (
          id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          event_id    uuid         NOT NULL REFERENCES event(id) ON DELETE CASCADE,
          name        varchar(255) NOT NULL,
          phone       varchar(30),
          email       varchar(255),
          address     varchar(500),
          sort_order  int          NOT NULL DEFAULT 0,
          created_at  timestamptz  NOT NULL DEFAULT now(),
          updated_at  timestamptz  NOT NULL DEFAULT now(),
          deleted_at  timestamptz,
          UNIQUE (id, event_id)
      );

      CREATE TABLE contributor_assignment (
          id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          event_id        uuid        NOT NULL REFERENCES event(id) ON DELETE CASCADE,
          user_id         uuid        NOT NULL REFERENCES "user"(id) ON DELETE RESTRICT,
          role            varchar(50) NOT NULL,
          responsibility  text,
          created_at      timestamptz NOT NULL DEFAULT now(),
          updated_at      timestamptz NOT NULL DEFAULT now(),
          deleted_at      timestamptz,
          UNIQUE (event_id, user_id)
      );
    `);

    // 8. event_item, planned_occurrence_item, annual_purchase_item
    await queryRunner.query(`
      CREATE TABLE event_item (
          id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          event_id                uuid          NOT NULL REFERENCES event(id) ON DELETE CASCADE,
          lineage_id              uuid          NOT NULL DEFAULT gen_random_uuid(),
          breakdown_id            uuid          NOT NULL REFERENCES item_breakdown(id) ON DELETE RESTRICT,
          vendor_id               uuid,
          title                   varchar(255)  NOT NULL,
          description             text,
          depends_on_participant  boolean       NOT NULL DEFAULT false,
          quantity                numeric(10,2) NOT NULL CHECK (quantity > 0),
          unit_price              numeric(15,2) NOT NULL CHECK (unit_price >= 0),
          sort_order              int           NOT NULL DEFAULT 0,
          created_at              timestamptz   NOT NULL DEFAULT now(),
          updated_at              timestamptz   NOT NULL DEFAULT now(),
          deleted_at              timestamptz,
          UNIQUE (event_id, lineage_id),
          UNIQUE (id, event_id),
          CONSTRAINT fk_event_item_vendor_same_event
              FOREIGN KEY (vendor_id, event_id) REFERENCES vendor(id, event_id)
      );

      CREATE INDEX ix_event_item_event ON event_item (event_id);

      CREATE TABLE planned_occurrence_item (
          id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          event_id             uuid          NOT NULL,
          event_item_id        uuid          NOT NULL,
          original_date        date          NOT NULL,
          is_included          boolean       NOT NULL,
          created_at           timestamptz   NOT NULL DEFAULT now(),
          updated_at           timestamptz   NOT NULL DEFAULT now(),
          deleted_at           timestamptz,
          CONSTRAINT fk_planned_occ_item_same_event
              FOREIGN KEY (event_item_id, event_id)
              REFERENCES event_item(id, event_id) ON DELETE CASCADE,
          CONSTRAINT ux_planned_occ_item UNIQUE (event_item_id, original_date)
      );

      CREATE INDEX ix_planned_occ_item_event_date ON planned_occurrence_item (event_id, original_date);

      CREATE TABLE annual_purchase_item (
          id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          budget_plan_version_id  uuid          NOT NULL REFERENCES budget_plan_version(id) ON DELETE CASCADE,
          lineage_id              uuid          NOT NULL DEFAULT gen_random_uuid(),
          name                    varchar(255)  NOT NULL,
          description             text,
          quantity                numeric(10,2) NOT NULL CHECK (quantity > 0),
          unit_price              numeric(15,2) NOT NULL CHECK (unit_price >= 0),
          sort_order              int           NOT NULL DEFAULT 0,
          created_at              timestamptz   NOT NULL DEFAULT now(),
          updated_at              timestamptz   NOT NULL DEFAULT now(),
          deleted_at              timestamptz,
          UNIQUE (budget_plan_version_id, lineage_id)
      );

      CREATE INDEX ix_annual_item_version ON annual_purchase_item (budget_plan_version_id);
    `);

    // Seed item_breakdown
    await queryRunner.query(`
      INSERT INTO item_breakdown (name, type, sort_order) VALUES
      ('Venue & Logistics', 'EVENT', 1),
      ('Catering & Entertainment', 'EVENT', 2),
      ('Equipment & Operations', 'EVENT', 3),
      ('Marketing & Prizes', 'EVENT', 4),
      ('Hardware', 'ANNUAL_PURCHASE', 1),
      ('Consumables', 'ANNUAL_PURCHASE', 2),
      ('Services', 'ANNUAL_PURCHASE', 3)
      ON CONFLICT (type, name) DO NOTHING;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS "annual_purchase_item" CASCADE;
      DROP TABLE IF EXISTS "planned_occurrence_item" CASCADE;
      DROP TABLE IF EXISTS "event_item" CASCADE;
      DROP TABLE IF EXISTS "contributor_assignment" CASCADE;
      DROP TABLE IF EXISTS "vendor" CASCADE;
      DROP TABLE IF EXISTS "agenda_item" CASCADE;
      DROP TABLE IF EXISTS "recurrence_exception" CASCADE;
      DROP TABLE IF EXISTS "recurrence_rule" CASCADE;
      DROP TABLE IF EXISTS "event" CASCADE;
      DROP TABLE IF EXISTS "event_identity" CASCADE;
      DROP TABLE IF EXISTS "budget_ledger_record" CASCADE;
      DROP TABLE IF EXISTS "budget_plan_version" CASCADE;
      DROP TABLE IF EXISTS "budget_plan" CASCADE;
      DROP TABLE IF EXISTS "item_breakdown" CASCADE;
    `);
  }
}
