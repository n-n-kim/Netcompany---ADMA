import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseTimestampEntity } from 'src/common/entities/base.entity';
import { User } from '../../user/entities/user.entity';
import { ReviewDecision, ReviewTargetType } from '../enums/review.enum';
import { ReviewSubmission } from './review-submission.entity';

/**
 * One Chairman decision on an object of the snapshot, or on one field of it.
 * target_id = live row id (no FK: the row may be deleted later, the snapshot keeps it).
 */
@Entity('review_item')
@Index(['submissionId', 'targetType', 'targetId', 'fieldName'], { unique: true })
export class ReviewItem extends BaseTimestampEntity {
  @Column({ type: 'uuid', name: 'submission_id' })
  submissionId: string;

  @ManyToOne(() => ReviewSubmission, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'submission_id' })
  submission?: ReviewSubmission;

  @Column({ type: 'varchar', length: 25, name: 'target_type' })
  targetType: ReviewTargetType;

  @Column({ type: 'uuid', name: 'target_id' })
  targetId: string;

  /** null = the whole object; otherwise 'title', 'description', 'unit_price' ... */
  @Column({ type: 'varchar', length: 60, name: 'field_name', nullable: true })
  fieldName: string | null;

  @Column({ type: 'varchar', length: 20, default: ReviewDecision.PENDING })
  decision: ReviewDecision;

  /** Required when CHANGE_REQUESTED. */
  @Column({ type: 'text', nullable: true })
  comment: string | null;

  /** Copied from the base submission because the object/field did not change. */
  @Column({ type: 'uuid', name: 'carried_from_id', nullable: true })
  carriedFromId: string | null;

  @ManyToOne(() => ReviewItem, { nullable: true })
  @JoinColumn({ name: 'carried_from_id' })
  carriedFrom?: ReviewItem | null;

  /** The resubmission that addressed this change request. */
  @Column({ type: 'uuid', name: 'resolved_in_submission_id', nullable: true })
  resolvedInSubmissionId: string | null;

  @ManyToOne(() => ReviewSubmission, { nullable: true })
  @JoinColumn({ name: 'resolved_in_submission_id' })
  resolvedInSubmission?: ReviewSubmission | null;

  @Column({ type: 'uuid', name: 'decided_by', nullable: true })
  decidedById: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'decided_by' })
  decidedBy?: User | null;

  @Column({ type: 'timestamptz', name: 'decided_at', nullable: true })
  decidedAt: Date | null;

  /** The club marked this change request as fixed on its side (bookkeeping only, not a decision). */
  @Column({ type: 'timestamptz', name: 'club_resolved_at', nullable: true })
  clubResolvedAt: Date | null;

  @Column({ type: 'uuid', name: 'club_resolved_by', nullable: true })
  clubResolvedById: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'club_resolved_by' })
  clubResolvedBy?: User | null;
}
