import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BaseEntity } from 'src/common/entities/base.entity';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';

/** Supplier list of a plan. Items and annual purchases pick from it. */
@Entity('vendor')
@Unique(['budgetPlanId', 'name'])
export class Vendor extends BaseEntity {
  @Column({ type: 'uuid', name: 'budget_plan_id' })
  budgetPlanId: string;

  @ManyToOne(() => BudgetPlan, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'budget_plan_id' })
  budgetPlan?: BudgetPlan;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ type: 'varchar', length: 150, name: 'contact_name', nullable: true })
  contactName: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  phone: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  email: string | null;

  @Column({ type: 'varchar', length: 30, name: 'tax_code', nullable: true })
  taxCode: string | null;

  @Column({ type: 'text', nullable: true })
  note: string | null;
}
