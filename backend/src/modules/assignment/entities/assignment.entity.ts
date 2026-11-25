import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BaseEntity } from 'src/common/entities/base.entity';
import { Event } from '../../event/entities/event.entity';
import { User } from '../../user/entities/user.entity';

/** A club member (CONTRIBUTOR / CLUB_OWNER) working on an event, with a responsibility. */
@Entity('assignment')
@Unique(['eventId', 'userId'])
export class Assignment extends BaseEntity {
  @Column({ type: 'uuid', name: 'event_id' })
  eventId: string;

  @ManyToOne(() => Event, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'event_id' })
  event?: Event;

  @Column({ type: 'uuid', name: 'user_id' })
  userId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ type: 'varchar', length: 255 })
  responsibility: string;
}
