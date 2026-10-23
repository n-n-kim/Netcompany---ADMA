import { BaseEntity } from 'src/common/entities/base.entity';
import { Column, Entity, ManyToOne, JoinColumn } from 'typeorm';
import { BudgetPlanVersionStatus } from '../enums/budget-plan-version-status.enum';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { User } from '../../user/entities/user.entity';

@Entity('budget_plan_version')
export class BudgetPlanVersion extends BaseEntity {
  @Column({ type: 'uuid', name: 'budget_plan_id' })
  budgetPlanId: string;

  @ManyToOne(() => BudgetPlan)
  @JoinColumn({ name: 'budget_plan_id' })
  budgetPlan: BudgetPlan;

  // bắt đầu từ version 1
  @Column({ type: 'int', name: 'version_no' })
  versionNo: number;

  @Column({ type: 'varchar', length: 20, default: BudgetPlanVersionStatus.DRAFT })
  status: BudgetPlanVersionStatus;

  @Column({ type: 'uuid', name: 'parent_version_id', nullable: true })
  parentVersionId: string | null;

  @ManyToOne(() => BudgetPlanVersion, { nullable: true })
  @JoinColumn({ name: 'parent_version_id' })
  parentVersion: BudgetPlanVersion | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'submitted_by' })
  submittedBy: User | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'submitted_by' })
  submitter?: User | null;

  @Column({ type: 'timestamptz', name: 'submitted_at', nullable: true })
  submittedAt: Date | null;
}

