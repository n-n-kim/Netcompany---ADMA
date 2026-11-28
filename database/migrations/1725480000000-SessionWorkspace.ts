import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Event operation, per session (occurrence):
 * - milestone + task: the checklist of a session; a task can be assigned to several people (assignee_ids).
 * - thread + thread_comment: discussions of a session. Replies are one level deep: parent_id is always
 *   the top comment, reply_to_id the comment answered (to show "replying to ...").
 * - cancellation_request: the club asks to call a session off; Chairman / FC decides.
 */
export class SessionWorkspace1725480000000 implements MigrationInterface {
  name = 'SessionWorkspace1725480000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE milestone (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        occurrence_id uuid NOT NULL REFERENCES occurrence(id) ON DELETE CASCADE,
        title varchar(200) NOT NULL,
        deadline_time time NULL,
        location varchar(200) NULL,
        sort_order int NOT NULL DEFAULT 0,
        created_by uuid NULL REFERENCES "user"(id) ON DELETE SET NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX ix_milestone_occurrence ON milestone (occurrence_id);

      CREATE TABLE task (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        milestone_id uuid NOT NULL REFERENCES milestone(id) ON DELETE CASCADE,
        occurrence_id uuid NOT NULL REFERENCES occurrence(id) ON DELETE CASCADE,
        title varchar(200) NOT NULL,
        description text NULL,
        priority varchar(10) NOT NULL DEFAULT 'MEDIUM',
        status varchar(12) NOT NULL DEFAULT 'TODO',
        assignee_ids uuid[] NOT NULL DEFAULT '{}',
        sort_order int NOT NULL DEFAULT 0,
        created_by uuid NULL REFERENCES "user"(id) ON DELETE SET NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX ix_task_occurrence ON task (occurrence_id);
      CREATE INDEX ix_task_milestone ON task (milestone_id);

      CREATE TABLE thread (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        occurrence_id uuid NOT NULL REFERENCES occurrence(id) ON DELETE CASCADE,
        title varchar(200) NOT NULL,
        body text NULL,
        created_by uuid NULL REFERENCES "user"(id) ON DELETE SET NULL,
        comment_count int NOT NULL DEFAULT 0,
        last_activity_at timestamptz NOT NULL DEFAULT now(),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX ix_thread_occurrence ON thread (occurrence_id);

      CREATE TABLE thread_comment (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        thread_id uuid NOT NULL REFERENCES thread(id) ON DELETE CASCADE,
        parent_id uuid NULL REFERENCES thread_comment(id) ON DELETE CASCADE,
        reply_to_id uuid NULL REFERENCES thread_comment(id) ON DELETE SET NULL,
        author_id uuid NULL REFERENCES "user"(id) ON DELETE SET NULL,
        body text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX ix_thread_comment_thread ON thread_comment (thread_id);

      CREATE TABLE cancellation_request (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        occurrence_id uuid NOT NULL REFERENCES occurrence(id) ON DELETE CASCADE,
        reason text NOT NULL,
        status varchar(10) NOT NULL DEFAULT 'PENDING',
        requested_by uuid NULL REFERENCES "user"(id) ON DELETE SET NULL,
        decided_by uuid NULL REFERENCES "user"(id) ON DELETE SET NULL,
        decided_at timestamptz NULL,
        decision_note text NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX ix_cancellation_request_occurrence ON cancellation_request (occurrence_id);
      CREATE UNIQUE INDEX ux_cancellation_request_pending ON cancellation_request (occurrence_id) WHERE status = 'PENDING';
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS cancellation_request;
      DROP TABLE IF EXISTS thread_comment;
      DROP TABLE IF EXISTS thread;
      DROP TABLE IF EXISTS task;
      DROP TABLE IF EXISTS milestone;
    `);
  }
}
