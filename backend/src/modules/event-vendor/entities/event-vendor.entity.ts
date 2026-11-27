import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BaseTimestampEntity } from 'src/common/entities/base.entity';
import { Event } from '../../event/entities/event.entity';
import { Vendor } from '../../vendor/entities/vendor.entity';

/** A vendor chosen for an event (Event Info, section 5). The event's items pick their vendor among these. */
@Entity('event_vendor')
@Unique(['eventId', 'vendorId'])
export class EventVendor extends BaseTimestampEntity {
  @Column({ type: 'uuid', name: 'event_id' })
  eventId: string;

  @ManyToOne(() => Event, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'event_id' })
  event?: Event;

  @Column({ type: 'uuid', name: 'vendor_id' })
  vendorId: string;

  @ManyToOne(() => Vendor)
  @JoinColumn({ name: 'vendor_id' })
  vendor?: Vendor;
}
