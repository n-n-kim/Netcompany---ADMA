import { Entity, Column } from 'typeorm';
import { BaseTimestampEntity } from 'src/common/entities/base.entity';

/**
 * Replies are one level deep: parentId is always the top comment of the conversation,
 * replyToId the comment actually answered (a reply to a reply sits next to it).
 */
@Entity('thread_comment')
export class ThreadComment extends BaseTimestampEntity {
  @Column({ type: 'uuid', name: 'thread_id' })
  threadId: string;

  @Column({ type: 'uuid', name: 'parent_id', nullable: true })
  parentId: string | null;

  @Column({ type: 'uuid', name: 'reply_to_id', nullable: true })
  replyToId: string | null;

  @Column({ type: 'uuid', name: 'author_id', nullable: true })
  authorId: string | null;

  @Column({ type: 'text' })
  body: string;
}
