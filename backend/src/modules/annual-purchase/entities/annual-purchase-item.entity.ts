import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from 'src/common/entities/base.entity';
import { ApprovalState } from 'src/common/enums/approval-state.enum';
import { numericTransformer } from 'src/common/transformers/numeric.transformer';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { ItemCategory } from '../../item-category/entities/item-category.entity';
import { Vendor } from '../../vendor/entities/vendor.entity';

/** Club-level purchase not tied to an event. */
@Entity('annual_purchase_item')
export class AnnualPurchaseItem extends BaseEntity {
  @Column({ type: 'uuid', name: 'budget_plan_id' })
  budgetPlanId: string;

  @ManyToOne(() => BudgetPlan, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'budget_plan_id' })
  budgetPlan?: BudgetPlan;

  @Column({ type: 'uuid', name: 'category_id', nullable: true })
  categoryId: string | null;

  @ManyToOne(() => ItemCategory, { nullable: true })
  @JoinColumn({ name: 'category_id' })
  category?: ItemCategory | null;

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

  @Column({ type: 'varchar', length: 30, nullable: true })
  unit: string | null;

  @Column({ type: 'numeric', precision: 18, scale: 2, name: 'unit_price', transformer: numericTransformer })
  unitPrice: number;

  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numericTransformer })
  quantity: number;

  /** 1..12 */
  @Column({ type: 'smallint', name: 'expected_month', nullable: true })
  expectedMonth: number | null;

  @Column({ type: 'varchar', length: 10, name: 'approval_state', default: ApprovalState.DRAFT })
  approvalState: ApprovalState;
}
