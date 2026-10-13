import { BaseEntity } from 'src/common/entities/base.entity';
import { Column, Entity, ManyToOne, JoinColumn } from 'typeorm';
import { BudgetPlanVersionStatus } from '../enums/budget-plan-version-status.enum';
import { SubmissionReason } from '../enums/submission-reason.enum';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { User } from '../../user/entities/user.entity';

@Entity('budget_plan_version')
export class BudgetPlanVersion extends BaseEntity {
  @Column({ type: 'uuid', name: 'budget_plan_id' })
  budgetPlanId: string;

  @ManyToOne(() => BudgetPlan)
  @JoinColumn({ name: 'budget_plan_id' })
  budgetPlan: BudgetPlan;

  @Column({ type: 'int', name: 'version_no', nullable: true })
  versionNo: number | null;

  @Column({ type: 'varchar', length: 20, default: BudgetPlanVersionStatus.DRAFT })
  status: BudgetPlanVersionStatus;

  @Column({ type: 'uuid', name: 'parent_version_id', nullable: true })
  parentVersionId: string | null;

  @ManyToOne(() => BudgetPlanVersion, { nullable: true })
  @JoinColumn({ name: 'parent_version_id' })
  parentVersion: BudgetPlanVersion | null;

  @Column({ type: 'varchar', length: 30, name: 'submission_reason', nullable: true })
  submissionReason: SubmissionReason | null;

  @Column({ type: 'text', name: 'change_summary', nullable: true })
  changeSummary: string | null;

  @Column({ type: 'uuid', name: 'submitted_by', nullable: true })
  submittedBy: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'submitted_by' })
  submitter: User | null;

  @Column({ type: 'timestamptz', name: 'submitted_at', nullable: true })
  submittedAt: Date | null;
}
