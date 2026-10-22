import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Unique,
} from 'typeorm';

@Entity('planned_occurrence_item')
@Unique(['eventItemId', 'originalDate'])
export class PlannedOccurrenceItem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'event_id' })
  eventId: string;

  @Column({ type: 'uuid', name: 'event_item_id' })
  eventItemId: string;

  @Column({ type: 'date', name: 'original_date' })
  originalDate: string;

  @Column({ type: 'boolean', name: 'is_included' })
  isIncluded: boolean;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;
}

