import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BaseTimestampEntity } from 'src/common/entities/base.entity';
import { numericTransformer } from 'src/common/transformers/numeric.transformer';
import { AdhocRequest } from '../../adhoc-request/entities/adhoc-request.entity';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { User } from '../../user/entities/user.entity';
import { SubmissionStatus, SubmitType } from '../enums/review.enum';

/** One submit of a plan: the whole plan frozen in `snapshot`, reviewed by the Chairman. */
@Entity('review_submission')
@Unique(['budgetPlanId', 'sequenceNo'])
export class ReviewSubmission extends BaseTimestampEntity {
  /** Round of a budget plan; null for a round of an ad-hoc request (exactly one is set). */
  @Column({ type: 'uuid', name: 'budget_plan_id', nullable: true })
  budgetPlanId: string | null;

  @ManyToOne(() => BudgetPlan, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'budget_plan_id' })
  budgetPlan?: BudgetPlan;

  /** Round of an ad-hoc request; null for a plan round. */
  @Column({ type: 'uuid', name: 'adhoc_request_id', nullable: true })
  adhocRequestId: string | null;

  @ManyToOne(() => AdhocRequest, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'adhoc_request_id' })
  adhocRequest?: AdhocRequest;

  /** 1, 2, 3 ... per plan */
  @Column({ type: 'int', name: 'sequence_no' })
  sequenceNo: number;

  @Column({ type: 'varchar', length: 10, name: 'submit_type' })
  submitType: SubmitType;

  @Column({ type: 'varchar', length: 20, default: SubmissionStatus.PENDING })
  status: SubmissionStatus;

  /** RESUBMIT -> the submission it answers; ADDITION -> the approved baseline; null = ORIGIN */
  @Column({ type: 'uuid', name: 'base_submission_id', nullable: true })
  baseSubmissionId: string | null;

  @ManyToOne(() => ReviewSubmission, { nullable: true })
  @JoinColumn({ name: 'base_submission_id' })
  baseSubmission?: ReviewSubmission | null;

  /** Whole plan frozen at submit time (vendors, categories, events + rule/occurrences/agenda/assignments/items/selections, annual purchases). */
  @Column({ type: 'jsonb' })
  snapshot: Record<string, unknown>;

  @Column({ type: 'numeric', precision: 18, scale: 2, name: 'snapshot_total', transformer: numericTransformer })
  snapshotTotal: number;

  /** Difference vs the base submission (RESUBMIT / ADDITION). */
  @Column({
    type: 'numeric',
    precision: 18,
    scale: 2,
    name: 'delta_total',
    nullable: true,
    transformer: numericTransformer,
  })
  deltaTotal: number | null;

  /** Club's message: reason of the adjustment / reply to the change request. */
  @Column({ type: 'text', name: 'club_note', nullable: true })
  clubNote: string | null;

  @Column({ type: 'uuid', name: 'submitted_by' })
  submittedById: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'submitted_by' })
  submittedBy?: User;

  @Column({ type: 'timestamptz', name: 'submitted_at', default: () => 'now()' })
  submittedAt: Date;

  @Column({ type: 'uuid', name: 'reviewed_by', nullable: true })
  reviewedById: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'reviewed_by' })
  reviewedBy?: User | null;

  @Column({ type: 'timestamptz', name: 'reviewed_at', nullable: true })
  reviewedAt: Date | null;

  /** Chairman's overall message. */
  @Column({ type: 'text', name: 'decision_note', nullable: true })
  decisionNote: string | null;
}
