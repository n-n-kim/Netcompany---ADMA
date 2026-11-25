import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BaseEntity } from 'src/common/entities/base.entity';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';

/** Budget category ("breakdown") of a plan, created by typing a name. Replaces item_breakdown. */
@Entity('item_category')
@Unique(['budgetPlanId', 'name'])
export class ItemCategory extends BaseEntity {
  @Column({ type: 'uuid', name: 'budget_plan_id' })
  budgetPlanId: string;

  @ManyToOne(() => BudgetPlan, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'budget_plan_id' })
  budgetPlan?: BudgetPlan;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Column({ type: 'int', name: 'sort_order', default: 0 })
  sortOrder: number;
}
