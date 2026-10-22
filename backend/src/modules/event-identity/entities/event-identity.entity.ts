import { Entity, Column, ManyToOne, JoinColumn } from 'typeorm';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { BaseEntity } from '../../../common/entities/base.entity';

@Entity('event_identity')
export class EventIdentity extends BaseEntity {

  @Column({ type: 'uuid', name: 'budget_plan_id' })
  budgetPlanId: string;

  @ManyToOne(() => BudgetPlan, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'budget_plan_id' })
  budgetPlan: BudgetPlan;

}

