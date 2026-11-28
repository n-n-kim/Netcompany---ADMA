import { Entity, Column, ManyToOne, JoinColumn } from 'typeorm';
import { BaseTimestampEntity } from 'src/common/entities/base.entity';
import { TaskPriority } from '../enums/task-priority.enum';
import { TaskStatus } from '../enums/task-status.enum';
import { Milestone } from './milestone.entity';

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
