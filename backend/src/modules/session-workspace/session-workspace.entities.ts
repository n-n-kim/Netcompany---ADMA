import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseTimestampEntity } from 'src/common/entities/base.entity';
import { Occurrence } from '../occurrence/entities/occurrence.entity';

export enum TaskStatus {
  TODO = 'TODO',
  IN_PROGRESS = 'IN_PROGRESS',
  DONE = 'DONE',
}

export enum TaskPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
}

export enum CancellationStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

/** A stage of a session's checklist (setup, check-in, ...). */
@Entity('milestone')
export class Milestone extends BaseTimestampEntity {
  @Column({ type: 'uuid', name: 'occurrence_id' })
  occurrenceId: string;

  @ManyToOne(() => Occurrence, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'occurrence_id' })
  occurrence?: Occurrence;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'time', name: 'deadline_time', nullable: true })
  deadlineTime: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  location: string | null;

  @Column({ type: 'int', name: 'sort_order', default: 0 })
  sortOrder: number;

  @Column({ type: 'uuid', name: 'created_by', nullable: true })
  createdBy: string | null;
}

@Entity('task')
export class Task extends BaseTimestampEntity {
  @Column({ type: 'uuid', name: 'milestone_id' })
  milestoneId: string;

  @ManyToOne(() => Milestone, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'milestone_id' })
  milestone?: Milestone;

  /** Copied from the milestone so a session's tasks list in one query. */
  @Column({ type: 'uuid', name: 'occurrence_id' })
  occurrenceId: string;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'varchar', length: 10, default: TaskPriority.MEDIUM })
  priority: TaskPriority;

  @Column({ type: 'varchar', length: 12, default: TaskStatus.TODO })
  status: TaskStatus;

  /** Several people can share a task. */
  @Column({ type: 'uuid', array: true, name: 'assignee_ids', default: () => "'{}'" })
  assigneeIds: string[];

  @Column({ type: 'int', name: 'sort_order', default: 0 })
  sortOrder: number;

  @Column({ type: 'uuid', name: 'created_by', nullable: true })
  createdBy: string | null;
}

@Entity('thread')
export class Thread extends BaseTimestampEntity {
  @Column({ type: 'uuid', name: 'occurrence_id' })
  occurrenceId: string;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'text', nullable: true })
  body: string | null;

  @Column({ type: 'uuid', name: 'created_by', nullable: true })
  createdBy: string | null;

  @Column({ type: 'int', name: 'comment_count', default: 0 })
  commentCount: number;

  @Column({ type: 'timestamptz', name: 'last_activity_at', default: () => 'now()' })
  lastActivityAt: Date;
}

/**
 * Replies are one level deep: parentId is always the top comment of the conversation,
 * replyToId the comment actually answered (a reply to a reply sits next to it).
 */
@Entity('thread_comment')
export class ThreadComment extends BaseTimestampEntity {
  @Column({ type: 'uuid', name: 'thread_id' })
  threadId: string;

  @Column({ type: 'uuid', name: 'parent_id', nullable: true })
  parentId: string | null;

  @Column({ type: 'uuid', name: 'reply_to_id', nullable: true })
  replyToId: string | null;

  @Column({ type: 'uuid', name: 'author_id', nullable: true })
  authorId: string | null;

  @Column({ type: 'text' })
  body: string;
}

/** The club asks to call a session off; Chairman / FC approves (session CANCELLED) or rejects. */
@Entity('cancellation_request')
export class CancellationRequest extends BaseTimestampEntity {
  @Column({ type: 'uuid', name: 'occurrence_id' })
  occurrenceId: string;

  @Column({ type: 'text' })
  reason: string;

  @Column({ type: 'varchar', length: 10, default: CancellationStatus.PENDING })
  status: CancellationStatus;

  @Column({ type: 'uuid', name: 'requested_by', nullable: true })
  requestedBy: string | null;

  @Column({ type: 'uuid', name: 'decided_by', nullable: true })
  decidedBy: string | null;

  @Column({ type: 'timestamptz', name: 'decided_at', nullable: true })
  decidedAt: Date | null;

  @Column({ type: 'text', name: 'decision_note', nullable: true })
  decisionNote: string | null;
}
