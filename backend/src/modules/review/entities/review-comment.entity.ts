import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from 'src/common/entities/base.entity';
import { User } from '../../user/entities/user.entity';
import { ReviewItem } from './review-item.entity';
import { ReviewSubmission } from './review-submission.entity';

/** Chairman <-> club discussion on a submission, or on one review item. */
@Entity('review_comment')
export class ReviewComment extends BaseEntity {
  @Column({ type: 'uuid', name: 'submission_id' })
  submissionId: string;

  @ManyToOne(() => ReviewSubmission, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'submission_id' })
  submission?: ReviewSubmission;

  /** null = comment on the whole submission */
  @Column({ type: 'uuid', name: 'review_item_id', nullable: true })
  reviewItemId: string | null;

  @ManyToOne(() => ReviewItem, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'review_item_id' })
  reviewItem?: ReviewItem | null;

  @Column({ type: 'uuid', name: 'author_id' })
  authorId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'author_id' })
  author?: User;

  @Column({ type: 'text' })
  body: string;

  /** The earlier message of the same thread this one answers (null = a new message). */
  @Column({ type: 'uuid', name: 'reply_to_id', nullable: true })
  replyToId: string | null;

  @ManyToOne(() => ReviewComment, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'reply_to_id' })
  replyTo?: ReviewComment | null;
}
