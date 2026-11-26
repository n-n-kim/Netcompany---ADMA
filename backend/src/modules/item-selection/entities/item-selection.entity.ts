import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { numericTransformer } from 'src/common/transformers/numeric.transformer';
import { Item } from '../../item/entities/item.entity';
import { Occurrence } from '../../occurrence/entities/occurrence.entity';

/** An occurrence an item is used in, with an optional quantity for that date. Replaces planned_occurrence_item. */
@Entity('item_selection')
@Unique(['itemId', 'occurrenceId'])
export class ItemSelection {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'item_id' })
  itemId: string;

  @ManyToOne(() => Item, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'item_id' })
  item?: Item;

  @Column({ type: 'uuid', name: 'occurrence_id' })
  occurrenceId: string;

  @ManyToOne(() => Occurrence, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'occurrence_id' })
  occurrence?: Occurrence;

  /** null = item.quantity */
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    name: 'quantity_override',
    nullable: true,
    transformer: numericTransformer,
  })
  quantityOverride: number | null;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;
}
