import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BaseEntity } from 'src/common/entities/base.entity';
import { User } from '../../user/entities/user.entity';
import { Club } from '../../club/entities/club.entity';

/** Supplier shared by the whole system. Event items and annual purchases of every plan pick from it. */
@Entity('vendor')
@Unique(['name'])
export class Vendor extends BaseEntity {
  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ type: 'varchar', length: 150, name: 'contact_name', nullable: true })
  contactName: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  phone: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  email: string | null;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  /** Club of the person who added it: anyone of that club (and the Chairman) can edit or delete it. */
  @Column({ type: 'uuid', name: 'club_id', nullable: true })
  clubId: string | null;

  @ManyToOne(() => Club, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'club_id' })
  club?: Club | null;

  /** Who added the vendor. */
  @Column({ type: 'uuid', name: 'created_by', nullable: true })
  createdById: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by' })
  createdBy?: User | null;
}
