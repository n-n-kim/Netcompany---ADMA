import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BaseTimestampEntity } from 'src/common/entities/base.entity';
import { Event } from '../../event/entities/event.entity';
import { OccurrenceSource, OccurrenceStatus } from '../enums/occurrence.enum';

/** One date of an event (replaces recurrence_exception + generated sessions). */
@Entity('occurrence')
@Unique(['eventId', 'occurrenceDate'])
export class Occurrence extends BaseTimestampEntity {
  @Column({ type: 'uuid', name: 'event_id' })
  eventId: string;

  @ManyToOne(() => Event, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'event_id' })
  event?: Event;

  @Column({ type: 'date', name: 'occurrence_date' })
  occurrenceDate: string;

  /** null = event.start_time */
  @Column({ type: 'time', name: 'start_time', nullable: true })
  startTime: string | null;

  @Column({ type: 'time', name: 'end_time', nullable: true })
  endTime: string | null;

  @Column({ type: 'varchar', length: 10 })
  source: OccurrenceSource;

  @Column({ type: 'varchar', length: 12, default: OccurrenceStatus.PLANNED })
  status: OccurrenceStatus;

  @Column({ type: 'varchar', length: 255, nullable: true })
  note: string | null;
}
