import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Unique,
} from 'typeorm';
import { ItemBreakdown } from '../../item-breakdown/entities/item-breakdown.entity';
import { Vendor } from '../../vendor/entities/vendor.entity';

@Entity('event_item')
@Unique(['eventId', 'lineageId'])
@Unique(['id', 'eventId'])
export class EventItem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'event_id' })
  eventId: string;

  @Column({ type: 'uuid', name: 'lineage_id', default: () => 'gen_random_uuid()' })
  lineageId: string;

  @Column({ type: 'uuid', name: 'breakdown_id' })
  breakdownId: string;

  @ManyToOne(() => ItemBreakdown)
  @JoinColumn({ name: 'breakdown_id' })
  breakdown: ItemBreakdown;

  @Column({ type: 'uuid', name: 'vendor_id', nullable: true })
  vendorId: string | null;

  @ManyToOne(() => Vendor, { nullable: true })
  @JoinColumn({ name: 'vendor_id' })
  vendor: Vendor | null;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'boolean', default: false, name: 'depends_on_participant' })
  dependsOnParticipant: boolean;

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 2,
    transformer: {
      to: (value: number) => value,
      from: (value: string) => Number(value),
    },
  })
  quantity: number;

  @Column({
    type: 'numeric',
    precision: 15,
    scale: 2,
    name: 'unit_price',
    transformer: {
      to: (value: number) => value,
      from: (value: string) => Number(value),
    },
  })
  unitPrice: number;

  @Column({ type: 'int', default: 0, name: 'sort_order' })
  sortOrder: number;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;
}

