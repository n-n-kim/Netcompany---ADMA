import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BaseEntity } from 'src/common/entities/base.entity';
import { Event } from '../../event/entities/event.entity';

/** Budget category ("breakdown") of an event, created by typing a name. Every item of the event sits in one. */
@Entity('item_category')
@Unique(['eventId', 'name'])
export class ItemCategory extends BaseEntity {
  @Column({ type: 'uuid', name: 'event_id' })
  eventId: string;

  @ManyToOne(() => Event, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'event_id' })
  event?: Event;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Column({ type: 'int', name: 'sort_order', default: 0 })
  sortOrder: number;
}
