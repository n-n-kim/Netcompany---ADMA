import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { RecurrenceFrequency } from '../enums/recurrence-frequency.enum';

@Entity('recurrence_rule')
export class RecurrenceRule {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'event_id', unique: true })
  eventId: string;

  @Column({
    type: 'varchar',
    length: 10,
    enum: RecurrenceFrequency,
  })
  frequency: RecurrenceFrequency;

  @Column({ type: 'int', default: 1 })
  interval: number;

  @Column({ type: 'smallint', array: true, nullable: true, name: 'by_weekday' })
  byWeekday: number[] | null;

  @Column({ type: 'smallint', array: true, nullable: true, name: 'by_month_day' })
  byMonthDay: number[] | null;

  @Column({ type: 'smallint', nullable: true, name: 'active_from_month' })
  activeFromMonth: number | null;

  @Column({ type: 'smallint', nullable: true, name: 'active_to_month' })
  activeToMonth: number | null;

  @Column({ type: 'date', name: 'series_start_date' })
  seriesStartDate: string;

  @Column({ type: 'date', name: 'series_end_date' })
  seriesEndDate: string;

  @Column({ type: 'time', name: 'session_start_time' })
  sessionStartTime: string;

  @Column({ type: 'int', name: 'session_duration_minutes' })
  sessionDurationMinutes: number;

  @Column({ type: 'varchar', length: 50, default: 'Asia/Ho_Chi_Minh' })
  timezone: string;

  @Column({ type: 'int', nullable: true, name: 'occurrence_count' })
  occurrenceCount: number | null;

  @Column({ type: 'timestamptz', nullable: true, name: 'first_occurrence_at' })
  firstOccurrenceAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true, name: 'last_occurrence_at' })
  lastOccurrenceAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;
}

