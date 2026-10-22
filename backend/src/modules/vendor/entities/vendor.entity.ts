import {
  Entity,
  Column,
  Unique,
} from 'typeorm';
import { BaseEntity } from '../../../common/entities/base.entity';

@Entity('vendor')
@Unique(['id', 'eventId'])
export class Vendor extends BaseEntity {

  @Column({ type: 'uuid', name: 'event_id' })
  eventId: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'varchar', length: 30, nullable: true })
  phone: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  email: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  address: string | null;

  @Column({ type: 'int', default: 0, name: 'sort_order' })
  sortOrder: number;

}

