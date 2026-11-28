import { Entity, Column, ManyToOne, JoinColumn } from 'typeorm';
import { BaseTimestampEntity } from 'src/common/entities/base.entity';
import { Occurrence } from '../../occurrence/entities/occurrence.entity';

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
