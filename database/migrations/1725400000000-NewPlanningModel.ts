import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * New planning model (docs/api-plan.md):
 * - one budget_plan per club per fiscal year, no versions (history = review_submission.snapshot)
 * - event.recurrence_rule is JSONB, dates live in occurrence
 * - item / item_selection / item_category replace event_item / planned_occurrence_item / item_breakdown
 * - review_submission / review_item / review_comment for the Chairman review
 *
 * Drops every old planning table (data is lost). club, "user" and fiscal_year rows are kept;
 * fiscal_year moves to the new columns. FY<N> is planned during year N and operated in N+1.
 */
export class NewPlanningModel1725400000000 implements MigrationInterface {
  name = "NewPlanningModel1725400000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS planned_occurrence_item, event_item, item_breakdown, recurrence_exception,
        recurrence_rule, agenda_item, contributor_assignment, event, event_identity, annual_purchase_item,
        vendor, budget_plan_version, budget_plan CASCADE;
    `);

    // ── fiscal_year ───────────────────────────────────────────────────────────
    await queryRunner.query(`
      ALTER TABLE fiscal_year
        ADD COLUMN planning_open_date     date,
        ADD COLUMN planning_deadline_date date,
        ADD COLUMN published_at           timestamptz,
        ADD COLUMN published_by           uuid REFERENCES "user"(id);

      UPDATE fiscal_year SET
        planning_open_date     = COALESCE((submission_open_date AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, make_date(year, 1, 1)),
        planning_deadline_date = COALESCE((submission_deadline_date AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, make_date(year, 12, 15)),
        published_at           = CASE WHEN status = 'PUBLISHED' THEN updated_at END;

      ALTER TABLE fiscal_year DROP CONSTRAINT IF EXISTS fiscal_year_status_check;
      ALTER TABLE fiscal_year DROP CONSTRAINT IF EXISTS fiscal_year_check;
      UPDATE fiscal_year SET status = 'PLANNING' WHERE status = 'PUBLISHED';

      ALTER TABLE fiscal_year
        DROP COLUMN submission_open_date,
        DROP COLUMN submission_deadline_date,
        DROP COLUMN started_date,
        DROP COLUMN ended_date,
        ALTER COLUMN planning_open_date SET NOT NULL,
        ALTER COLUMN planning_deadline_date SET NOT NULL,
        ALTER COLUMN year TYPE smallint,
        ALTER COLUMN target_budget_pool TYPE numeric(18, 2),
        ALTER COLUMN status TYPE varchar(20),
        ADD CONSTRAINT fiscal_year_status_check CHECK (status IN ('DRAFT', 'PLANNING', 'OPERATING', 'CLOSED')),
        ADD CONSTRAINT fiscal_year_planning_dates_check CHECK (planning_open_date <= planning_deadline_date);
    `);

    // ── budget plan + plan-level lists ───────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE budget_plan (
        id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        code                    varchar(30) NOT NULL UNIQUE,
        club_id                 uuid NOT NULL REFERENCES club(id),
        fiscal_year_id          uuid NOT NULL REFERENCES fiscal_year(id),
        status                  varchar(20) NOT NULL DEFAULT 'DRAFT'
                                CHECK (status IN ('DRAFT', 'SUBMITTED', 'CHANGES_REQUESTED', 'APPROVED', 'REJECTED', 'OPERATING', 'CLOSED')),
        has_pending_adjustment  boolean NOT NULL DEFAULT false,
        latest_submission_id    uuid,
        approved_submission_id  uuid,
        approved_total          numeric(18, 2),
        created_at              timestamptz NOT NULL DEFAULT now(),
        updated_at              timestamptz NOT NULL DEFAULT now(),
        deleted_at              timestamptz,
        UNIQUE (club_id, fiscal_year_id)
      );

      CREATE TABLE vendor (
        id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        budget_plan_id  uuid NOT NULL REFERENCES budget_plan(id) ON DELETE CASCADE,
        name            varchar(200) NOT NULL,
        contact_name    varchar(150),
        phone           varchar(30),
        email           varchar(255),
        tax_code        varchar(30),
        note            text,
        created_at      timestamptz NOT NULL DEFAULT now(),
        updated_at      timestamptz NOT NULL DEFAULT now(),
        deleted_at      timestamptz
      );
      CREATE UNIQUE INDEX ux_vendor_name ON vendor (budget_plan_id, lower(name)) WHERE deleted_at IS NULL;

      CREATE TABLE item_category (
        id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        budget_plan_id  uuid NOT NULL REFERENCES budget_plan(id) ON DELETE CASCADE,
        name            varchar(150) NOT NULL,
        sort_order      int NOT NULL DEFAULT 0,
        created_at      timestamptz NOT NULL DEFAULT now(),
        updated_at      timestamptz NOT NULL DEFAULT now(),
        deleted_at      timestamptz
      );
      CREATE UNIQUE INDEX ux_item_category_name ON item_category (budget_plan_id, lower(name)) WHERE deleted_at IS NULL;
    `);

    // ── event + schedule ─────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE event (
        id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        budget_plan_id         uuid NOT NULL REFERENCES budget_plan(id) ON DELETE CASCADE,
        title                  varchar(200) NOT NULL,
        description            text,
        location               varchar(255),
        expected_participants  int NOT NULL DEFAULT 0 CHECK (expected_participants >= 0),
        frequency              varchar(10) NOT NULL CHECK (frequency IN ('ONCE', 'WEEKLY', 'MONTHLY')),
        recurrence_rule        jsonb,
        start_date             date NOT NULL,
        end_date               date NOT NULL,
        start_time             time,
        end_time               time,
        timezone               varchar(50) NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
        approval_state         varchar(10) NOT NULL DEFAULT 'DRAFT' CHECK (approval_state IN ('DRAFT', 'APPROVED', 'MODIFIED')),
        created_by             uuid REFERENCES "user"(id),
        created_at             timestamptz NOT NULL DEFAULT now(),
        updated_at             timestamptz NOT NULL DEFAULT now(),
        deleted_at             timestamptz,
        CHECK (start_date <= end_date),
        CHECK ((frequency = 'ONCE') = (recurrence_rule IS NULL))
      );
      CREATE INDEX ix_event_plan ON event (budget_plan_id);

      CREATE TABLE occurrence (
        id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        event_id         uuid NOT NULL REFERENCES event(id) ON DELETE CASCADE,
        occurrence_date  date NOT NULL,
        start_time       time,
        end_time         time,
        source           varchar(10) NOT NULL CHECK (source IN ('RULE', 'MANUAL')),
        status           varchar(12) NOT NULL DEFAULT 'PLANNED'
                         CHECK (status IN ('PLANNED', 'EXCLUDED', 'SCHEDULED', 'COMPLETED', 'CANCELLED')),
        note             varchar(255),
        created_at       timestamptz NOT NULL DEFAULT now(),
        updated_at       timestamptz NOT NULL DEFAULT now(),
        UNIQUE (event_id, occurrence_date),
        CHECK (source = 'RULE' OR status <> 'EXCLUDED')
      );

      CREATE TABLE agenda_item (
        id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        event_id     uuid NOT NULL REFERENCES event(id) ON DELETE CASCADE,
        sort_order   int NOT NULL DEFAULT 0,
        start_time   time,
        end_time     time,
        title        varchar(200) NOT NULL,
        description  text,
        created_at   timestamptz NOT NULL DEFAULT now(),
        updated_at   timestamptz NOT NULL DEFAULT now(),
        deleted_at   timestamptz
      );
      CREATE INDEX ix_agenda_event ON agenda_item (event_id, sort_order);

      CREATE TABLE assignment (
        id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        event_id        uuid NOT NULL REFERENCES event(id) ON DELETE CASCADE,
        user_id         uuid NOT NULL REFERENCES "user"(id),
        responsibility  varchar(255) NOT NULL,
        created_at      timestamptz NOT NULL DEFAULT now(),
        updated_at      timestamptz NOT NULL DEFAULT now(),
        deleted_at      timestamptz
      );
      CREATE UNIQUE INDEX ux_assignment ON assignment (event_id, user_id) WHERE deleted_at IS NULL;
    `);

    // ── budget lines ─────────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE item (
        id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        event_id        uuid NOT NULL REFERENCES event(id) ON DELETE CASCADE,
        category_id     uuid NOT NULL REFERENCES item_category(id),
        vendor_id       uuid REFERENCES vendor(id),
        code            varchar(30),
        name            varchar(200) NOT NULL,
        description     text,
        unit            varchar(30),
        unit_price      numeric(18, 2) NOT NULL CHECK (unit_price >= 0),
        quantity_mode   varchar(20) NOT NULL DEFAULT 'FIXED' CHECK (quantity_mode IN ('FIXED', 'PER_PARTICIPANT')),
        quantity        numeric(12, 2) NOT NULL CHECK (quantity > 0),
        approval_state  varchar(10) NOT NULL DEFAULT 'DRAFT' CHECK (approval_state IN ('DRAFT', 'APPROVED', 'MODIFIED')),
        created_at      timestamptz NOT NULL DEFAULT now(),
        updated_at      timestamptz NOT NULL DEFAULT now(),
        deleted_at      timestamptz
      );
      CREATE INDEX ix_item_event ON item (event_id);

      CREATE TABLE item_selection (
        id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        item_id            uuid NOT NULL REFERENCES item(id) ON DELETE CASCADE,
        occurrence_id      uuid NOT NULL REFERENCES occurrence(id) ON DELETE CASCADE,
        quantity_override  numeric(12, 2) CHECK (quantity_override > 0),
        created_at         timestamptz NOT NULL DEFAULT now(),
        UNIQUE (item_id, occurrence_id)
      );

      CREATE TABLE annual_purchase_item (
        id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        budget_plan_id  uuid NOT NULL REFERENCES budget_plan(id) ON DELETE CASCADE,
        category_id     uuid REFERENCES item_category(id),
        vendor_id       uuid REFERENCES vendor(id),
        code            varchar(30),
        name            varchar(200) NOT NULL,
        description     text,
        unit            varchar(30),
        unit_price      numeric(18, 2) NOT NULL CHECK (unit_price >= 0),
        quantity        numeric(12, 2) NOT NULL CHECK (quantity > 0),
        expected_month  smallint CHECK (expected_month BETWEEN 1 AND 12),
        approval_state  varchar(10) NOT NULL DEFAULT 'DRAFT' CHECK (approval_state IN ('DRAFT', 'APPROVED', 'MODIFIED')),
        created_at      timestamptz NOT NULL DEFAULT now(),
        updated_at      timestamptz NOT NULL DEFAULT now(),
        deleted_at      timestamptz
      );
      CREATE INDEX ix_annual_plan ON annual_purchase_item (budget_plan_id);
    `);

    // ── review ───────────────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE review_submission (
        id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        budget_plan_id      uuid NOT NULL REFERENCES budget_plan(id) ON DELETE CASCADE,
        sequence_no         int NOT NULL,
        submit_type         varchar(10) NOT NULL CHECK (submit_type IN ('ORIGIN', 'RESUBMIT', 'ADDITION')),
        status              varchar(20) NOT NULL DEFAULT 'PENDING'
                            CHECK (status IN ('PENDING', 'IN_REVIEW', 'APPROVED', 'CHANGES_REQUESTED', 'REJECTED', 'WITHDRAWN')),
        base_submission_id  uuid REFERENCES review_submission(id),
        snapshot            jsonb NOT NULL,
        snapshot_total      numeric(18, 2) NOT NULL,
        delta_total         numeric(18, 2),
        club_note           text,
        submitted_by        uuid NOT NULL REFERENCES "user"(id),
        submitted_at        timestamptz NOT NULL DEFAULT now(),
        reviewed_by         uuid REFERENCES "user"(id),
        reviewed_at         timestamptz,
        decision_note       text,
        created_at          timestamptz NOT NULL DEFAULT now(),
        updated_at          timestamptz NOT NULL DEFAULT now(),
        UNIQUE (budget_plan_id, sequence_no),
        CHECK ((submit_type = 'ORIGIN') = (base_submission_id IS NULL))
      );
      CREATE UNIQUE INDEX ux_submission_open ON review_submission (budget_plan_id) WHERE status IN ('PENDING', 'IN_REVIEW');
      CREATE INDEX ix_submission_queue ON review_submission (status, submitted_at);

      ALTER TABLE budget_plan
        ADD CONSTRAINT fk_plan_latest_submission   FOREIGN KEY (latest_submission_id)   REFERENCES review_submission(id),
        ADD CONSTRAINT fk_plan_approved_submission FOREIGN KEY (approved_submission_id) REFERENCES review_submission(id);

      CREATE TABLE review_item (
        id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        submission_id              uuid NOT NULL REFERENCES review_submission(id) ON DELETE CASCADE,
        target_type                varchar(25) NOT NULL
                                   CHECK (target_type IN ('PLAN', 'EVENT', 'OCCURRENCE', 'AGENDA_ITEM', 'ASSIGNMENT', 'ITEM', 'ANNUAL_PURCHASE_ITEM', 'VENDOR')),
        target_id                  uuid NOT NULL,
        field_name                 varchar(60),
        decision                   varchar(20) NOT NULL DEFAULT 'PENDING'
                                   CHECK (decision IN ('PENDING', 'APPROVED', 'CHANGE_REQUESTED', 'REJECTED')),
        comment                    text,
        carried_from_id            uuid REFERENCES review_item(id),
        resolved_in_submission_id  uuid REFERENCES review_submission(id),
        decided_by                 uuid REFERENCES "user"(id),
        decided_at                 timestamptz,
        created_at                 timestamptz NOT NULL DEFAULT now(),
        updated_at                 timestamptz NOT NULL DEFAULT now(),
        CHECK (decision <> 'CHANGE_REQUESTED' OR comment IS NOT NULL)
      );
      CREATE UNIQUE INDEX ux_review_item_target ON review_item (submission_id, target_type, target_id, COALESCE(field_name, ''));

      CREATE TABLE review_comment (
        id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        submission_id   uuid NOT NULL REFERENCES review_submission(id) ON DELETE CASCADE,
        review_item_id  uuid REFERENCES review_item(id) ON DELETE CASCADE,
        author_id       uuid NOT NULL REFERENCES "user"(id),
        body            text NOT NULL,
        created_at      timestamptz NOT NULL DEFAULT now(),
        updated_at      timestamptz NOT NULL DEFAULT now(),
        deleted_at      timestamptz
      );
      CREATE INDEX ix_review_comment ON review_comment (submission_id, review_item_id, created_at);
    `);
  }

  public async down(): Promise<void> {
    throw new Error("NewPlanningModel cannot be reverted: the old planning tables were dropped.");
  }
}
