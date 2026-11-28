import { Entity, Column } from 'typeorm';
import { BaseTimestampEntity } from 'src/common/entities/base.entity';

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
