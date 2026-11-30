import { Injectable, ForbiddenException, UnprocessableEntityException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { PlanAccessService } from 'src/common/access/plan-access.service';
import { PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { isChairmanOrFc, isInClub } from 'src/common/utils/role';
import { buildWhere } from 'src/common/zod/list.zod';
import { CommentListQuery } from '../dto/queries/comment-list-query.dto';
import { CreateCommentBody } from '../dto/requests/create-comment-body.dto';
import { PatchCommentBody } from '../dto/requests/patch-comment-body.dto';
import { ReviewComment } from '../entities/review-comment.entity';
import { ReviewItem } from '../entities/review-item.entity';
import { ReviewSubmission } from '../entities/review-submission.entity';
import { ReviewCommentRepository } from '../repositories/review-comment.repository';
import { readableSubmissionIds } from './review-item.service';
import { ReviewSubmissionService } from './review-submission.service';
import { NotificationService } from '../../notification/services/notification.service';

@Injectable()
export class ReviewCommentService {
  constructor(
    private readonly commentRepository: ReviewCommentRepository,
    @InjectRepository(ReviewSubmission) private readonly submissionRepository: Repository<ReviewSubmission>,
    @InjectRepository(ReviewItem) private readonly reviewItemRepository: Repository<ReviewItem>,
    private readonly submissionService: ReviewSubmissionService,
    private readonly access: PlanAccessService,
    private readonly notifications: NotificationService,
  ) {}

  async findAll(query: CommentListQuery, user: UserPayload): Promise<PaginationResult<ReviewComment>> {
    this.access.requireParentFilter(Boolean(query.submissionId || query.ids || query.reviewItemId), 'submissionId, reviewItemId or ids');
    const where = buildWhere<ReviewComment>(query, { idLists: ['submissionId', 'reviewItemId', 'authorId', 'replyToId'], equals: ['body'] });
    let submissionIds = query.submissionId;
    if (!submissionIds && query.reviewItemId) {
      submissionIds = (await this.reviewItemRepository.findBy({ id: In(query.reviewItemId) })).map((i) => i.submissionId);
    }
    if (!submissionIds) submissionIds = (await this.commentRepository.findBy({ id: In(query.ids!) })).map((c) => c.submissionId);
    where.submissionId = In(await readableSubmissionIds(this.submissionRepository, this.access, [...new Set(submissionIds)], user));
    return this.commentRepository.findWithPagination({ where, order: { createdAt: 'ASC' }, page: query.page, limit: query.limit });
  }

  /** Chairman / FC and members of the club can talk on a submission. */
  async create(body: CreateCommentBody, user: UserPayload): Promise<ReviewComment> {
    const submission = await this.submissionService.findOne(body.submissionId, user);
    if (!isChairmanOrFc(user) && !isInClub(user)) throw new ForbiddenException('You cannot comment on this plan');
    if (body.reviewItemId) {
      const item = await this.reviewItemRepository.findOneBy({ id: body.reviewItemId });
      if (!item || item.submissionId !== submission.id) throw new UnprocessableEntityException('Review item not in this submission');
    }
    if (body.replyToId) {
      const parent = await this.commentRepository.findOneBy({ id: body.replyToId });
      if (!parent || parent.submissionId !== submission.id || (parent.reviewItemId ?? null) !== (body.reviewItemId ?? null)) {
        throw new UnprocessableEntityException('You can only reply to a message of the same thread');
      }
    }
    const comment = await this.commentRepository.save(
      this.commentRepository.create({
        submissionId: submission.id,
        reviewItemId: body.reviewItemId ?? null,
        replyToId: body.replyToId ?? null,
        authorId: user.userId,
        body: body.body,
      }),
    );
    await this.notifications.onComment(comment, submission, user);
    return comment;
  }

  async update(id: string, body: PatchCommentBody, user: UserPayload): Promise<ReviewComment> {
    const comment = await this.own(id, user);
    comment.body = body.body;
    return this.commentRepository.save(comment);
  }

  async remove(id: string, user: UserPayload): Promise<void> {
    await this.own(id, user);
    await this.commentRepository.softDelete({ id });
  }

  private async own(id: string, user: UserPayload): Promise<ReviewComment> {
    const comment = await this.commentRepository.findOneBy({ id });
    if (!comment) throw new NotFoundException('Comment not found');
    if (comment.authorId !== user.userId) throw new ForbiddenException('Only the author can change a comment');
    return comment;
  }
}
