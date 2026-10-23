import {
  Entity,
  Column,
  Unique,
} from 'typeorm';
import { RecurrenceExceptionType } from '../enums/recurrence-exception-type.enum';
import { BaseEntity } from '../../../common/entities/base.entity';

@Entity('recurrence_exception')
@Unique(['eventId', 'originalDate'])
export class RecurrenceException extends BaseEntity {

  @Column({ type: 'uuid', name: 'event_id' })
  eventId: string;

  @Column({ type: 'date', name: 'original_date' })
  originalDate: string;

  @Column({
    type: 'varchar',
    length: 15,
    enum: RecurrenceExceptionType,
  })
  type: RecurrenceExceptionType;

  @Column({ type: 'date', nullable: true, name: 'override_date' })
  overrideDate: string | null;

  @Column({ type: 'time', nullable: true, name: 'override_session_start_time' })
  overrideSessionStartTime: string | null;

  @Column({ type: 'int', nullable: true, name: 'override_duration_minutes' })
  overrideDurationMinutes: number | null;

}

