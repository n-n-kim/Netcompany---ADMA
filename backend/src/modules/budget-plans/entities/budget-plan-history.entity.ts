import { RoleName } from 'src/common/enums/role-name.enum';
import { User } from 'src/modules/user/entities/user.entity';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { BudgetPlanHistoryEvent } from '../enums/budget-plan-history-event.enum';
import { BudgetPlanStatus } from '../enums/budget-plan-status.enum';
import { BudgetPlan } from './budget-plan.entity';

@Entity('budget_plan_history')
export class BudgetPlanHistory {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'budget_plan_id' })
  budgetPlanId: string;

  @ManyToOne(() => BudgetPlan, (budgetPlan) => budgetPlan.history, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'budget_plan_id' })
  budgetPlan: BudgetPlan;

  @Column({ type: 'uuid', name: 'actor_id' })
  actorId: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'actor_id' })
  actor: User;

  @Column({ type: 'varchar', length: 32, name: 'actor_role' })
  actorRole: RoleName;

  @Column({ type: 'varchar', length: 64, name: 'event_type' })
  eventType: BudgetPlanHistoryEvent;

  @Column({ type: 'varchar', length: 32, name: 'from_status', nullable: true })
  fromStatus: BudgetPlanStatus | null;

  @Column({ type: 'varchar', length: 32, name: 'to_status' })
  toStatus: BudgetPlanStatus;

  @Column({ type: 'jsonb', name: 'after_data' })
  afterData: Record<string, unknown>;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;
}
