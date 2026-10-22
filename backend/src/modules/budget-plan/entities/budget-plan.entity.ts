import { BaseEntity } from 'src/common/entities/base.entity';
import { Column, Entity, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
import { BudgetPlanStatus } from '../enums/budget-plan-status.enum';
import { Club } from '../../club/entities/club.entity';
import { FiscalYear } from '../../fiscal-year/entities/fiscal-year.entity';
import { User } from '../../user/entities/user.entity';

@Entity('budget_plan')
export class BudgetPlan extends BaseEntity {
  @Column({ type: 'uuid', name: 'club_id' })
  clubId: string;

  @ManyToOne(() => Club)
  @JoinColumn({ name: 'club_id' })
  club: Club;

  @Column({ type: 'uuid', name: 'fiscal_year_id' })
  fiscalYearId: string;

  @ManyToOne(() => FiscalYear)
  @JoinColumn({ name: 'fiscal_year_id' })
  fiscalYear: FiscalYear;

  @Column({ type: 'uuid', name: 'owner_id', nullable: true })
  ownerId: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'owner_id' })
  owner: User | null;

  @Column({ type: 'varchar', length: 20, default: BudgetPlanStatus.DRAFT })
  status: BudgetPlanStatus;

  @Column({ type: 'uuid', name: 'latest_submitted_version_id', nullable: true })
  latestSubmittedVersionId: string | null;

  @Column({ type: 'uuid', name: 'approved_version_id', nullable: true })
  approvedVersionId: string | null;

  @Column({ type: 'uuid', name: 'created_by' })
  createdBy: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'created_by' })
  creator: User;
}

