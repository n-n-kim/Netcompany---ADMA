import { BaseEntity } from 'src/common/entities/base.entity';
import { Club } from 'src/modules/club/entities/club.entity';
import { FiscalYear } from 'src/modules/fiscal-year/entities/fiscal-year.entity';
import { User } from 'src/modules/user/entities/user.entity';
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  Unique,
  VersionColumn,
} from 'typeorm';
import { BudgetPlanStatus } from '../enums/budget-plan-status.enum';
import { BudgetPlanType } from '../enums/budget-plan-type.enum';
import { BudgetPlanGroup } from './budget-plan-group.entity';
import { BudgetPlanHistory } from './budget-plan-history.entity';

@Entity('budget_plan')
@Unique('UQ_budget_plan_club_fiscal_year', ['clubId', 'fiscalYearId'])
@Index('IDX_budget_plan_club_fiscal_status', [
  'clubId',
  'fiscalYearId',
  'status',
])
export class BudgetPlan extends BaseEntity {
  @Column({ type: 'uuid', name: 'fiscal_year_id' })
  fiscalYearId: string;

  @ManyToOne(() => FiscalYear, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'fiscal_year_id' })
  fiscalYear: FiscalYear;

  @Column({ type: 'uuid', name: 'club_id' })
  clubId: string;

  @ManyToOne(() => Club, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'club_id' })
  club: Club;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'varchar', length: 16, name: 'plan_type', default: BudgetPlanType.ANNUAL })
  planType: BudgetPlanType;

  @Column({ type: 'date', name: 'start_date', nullable: true })
  startDate: string | null;

  @Column({ type: 'date', name: 'end_date', nullable: true })
  endDate: string | null;

  @Column({ type: 'varchar', length: 3, default: 'VND' })
  currency: string;

  @Column({ type: 'varchar', length: 32, default: BudgetPlanStatus.DRAFT })
  status: BudgetPlanStatus;

  @Column({
    type: 'numeric',
    precision: 18,
    scale: 0,
    name: 'total_planned_amount',
    default: 0,
  })
  totalPlannedAmount: string;

  @VersionColumn({ type: 'int', default: 1 })
  version: number;

  @Column({ type: 'uuid', name: 'created_by' })
  createdById: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  createdBy: User;

  @Column({ type: 'uuid', name: 'submitted_by', nullable: true })
  submittedById: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'submitted_by' })
  submittedBy: User | null;

  @Column({ type: 'timestamptz', name: 'submitted_at', nullable: true })
  submittedAt: Date | null;

  @Column({ type: 'uuid', name: 'reviewed_by', nullable: true })
  reviewedById: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'reviewed_by' })
  reviewedBy: User | null;

  @Column({ type: 'timestamptz', name: 'reviewed_at', nullable: true })
  reviewedAt: Date | null;

  @Column({ type: 'text', name: 'review_comment', nullable: true })
  reviewComment: string | null;

  @OneToMany(() => BudgetPlanGroup, (group) => group.budgetPlan)
  groups: BudgetPlanGroup[];

  @OneToMany(() => BudgetPlanHistory, (history) => history.budgetPlan)
  history: BudgetPlanHistory[];
}
