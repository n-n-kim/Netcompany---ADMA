import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BaseEntity } from 'src/common/entities/base.entity';
import { numericTransformer } from 'src/common/transformers/numeric.transformer';
import { Club } from '../../club/entities/club.entity';
import { FiscalYear } from '../../fiscal-year/entities/fiscal-year.entity';
import { ReviewSubmission } from '../../review/entities/review-submission.entity';
import { BudgetPlanStatus } from '../enums/budget-plan-status.enum';

/** One plan per club per fiscal year. History lives in review_submission snapshots. */
@Entity('budget_plan')
@Unique(['clubId', 'fiscalYearId'])
export class BudgetPlan extends BaseEntity {
  /** e.g. BP-2026-BAD */
  @Column({ type: 'varchar', length: 30, unique: true })
  code: string;

  @Column({ type: 'uuid', name: 'club_id' })
  clubId: string;

  @ManyToOne(() => Club)
  @JoinColumn({ name: 'club_id' })
  club?: Club;

  @Column({ type: 'uuid', name: 'fiscal_year_id' })
  fiscalYearId: string;

  @ManyToOne(() => FiscalYear)
  @JoinColumn({ name: 'fiscal_year_id' })
  fiscalYear?: FiscalYear;

  @Column({ type: 'varchar', length: 20, default: BudgetPlanStatus.DRAFT })
  status: BudgetPlanStatus;

  /** An ADDITION submission is open on top of the approved plan (status stays APPROVED). */
  @Column({ type: 'boolean', name: 'has_pending_adjustment', default: false })
  hasPendingAdjustment: boolean;

  @Column({ type: 'uuid', name: 'latest_submission_id', nullable: true })
  latestSubmissionId: string | null;

  @ManyToOne(() => ReviewSubmission, { nullable: true, createForeignKeyConstraints: true })
  @JoinColumn({ name: 'latest_submission_id' })
  latestSubmission?: ReviewSubmission | null;

  /** Baseline used by operation and by ADDITION diffs. */
  @Column({ type: 'uuid', name: 'approved_submission_id', nullable: true })
  approvedSubmissionId: string | null;

  @ManyToOne(() => ReviewSubmission, { nullable: true })
  @JoinColumn({ name: 'approved_submission_id' })
  approvedSubmission?: ReviewSubmission | null;

  @Column({
    type: 'numeric',
    precision: 18,
    scale: 2,
    name: 'approved_total',
    nullable: true,
    transformer: numericTransformer,
  })
  approvedTotal: number | null;
}
