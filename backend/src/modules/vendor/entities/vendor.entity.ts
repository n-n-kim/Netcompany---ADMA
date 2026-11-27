import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from 'src/common/entities/base.entity';
import { User } from '../../user/entities/user.entity';
import { Club } from '../../club/entities/club.entity';

/**
 * Supplier of one club (club_id): only that club sees and changes it. Vendors added by the board
 * (club_id NULL) are shared by every club. The name is unique per club (index ux_vendor_club_name).
 */
@Entity('vendor')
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

  /** Owner club: only its members see and change the vendor. NULL = added by the board, shared by every club. */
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
