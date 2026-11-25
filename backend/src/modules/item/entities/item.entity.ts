import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from 'src/common/entities/base.entity';
import { ApprovalState } from 'src/common/enums/approval-state.enum';
import { numericTransformer } from 'src/common/transformers/numeric.transformer';
import { Event } from '../../event/entities/event.entity';
import { ItemCategory } from '../../item-category/entities/item-category.entity';
import { Vendor } from '../../vendor/entities/vendor.entity';
import { QuantityMode } from '../enums/quantity-mode.enum';

/**
 * Budget line of an event (replaces event_item).
 * The occurrences it is used in are listed in item_selection.
 */
@Entity('item')
export class Item extends BaseEntity {
  @Column({ type: 'uuid', name: 'event_id' })
  eventId: string;

  @ManyToOne(() => Event, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'event_id' })
  event?: Event;

  @Column({ type: 'uuid', name: 'category_id' })
  categoryId: string;

  @ManyToOne(() => ItemCategory)
  @JoinColumn({ name: 'category_id' })
  category?: ItemCategory;

  @Column({ type: 'uuid', name: 'vendor_id', nullable: true })
  vendorId: string | null;

  @ManyToOne(() => Vendor, { nullable: true })
  @JoinColumn({ name: 'vendor_id' })
  vendor?: Vendor | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  code: string | null;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  /** 'pcs', 'hour', 'person' ... */
  @Column({ type: 'varchar', length: 30, nullable: true })
  unit: string | null;

  @Column({ type: 'numeric', precision: 18, scale: 2, name: 'unit_price', transformer: numericTransformer })
  unitPrice: number;

  @Column({ type: 'varchar', length: 20, name: 'quantity_mode', default: QuantityMode.FIXED })
  quantityMode: QuantityMode;

  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numericTransformer })
  quantity: number;

  @Column({ type: 'varchar', length: 10, name: 'approval_state', default: ApprovalState.DRAFT })
  approvalState: ApprovalState;
}
