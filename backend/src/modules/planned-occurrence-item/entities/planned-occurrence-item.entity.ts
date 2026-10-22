import {
  Entity,
  Column,
  Unique,
} from 'typeorm';
import { BaseEntity } from '../../../common/entities/base.entity';

@Entity('planned_occurrence_item')
@Unique(['eventItemId', 'originalDate'])
export class PlannedOccurrenceItem extends BaseEntity {

  @Column({ type: 'uuid', name: 'event_id' })
  eventId: string;

  @Column({ type: 'uuid', name: 'event_item_id' })
  eventItemId: string;

  @Column({ type: 'date', name: 'original_date' })
  originalDate: string;

  @Column({ type: 'boolean', name: 'is_included' })
  isIncluded: boolean;

}

