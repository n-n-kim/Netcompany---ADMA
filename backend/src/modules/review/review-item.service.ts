import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, IsNull, Not, Repository } from 'typeorm';
import { BaseRepository, PaginationResult } from 'src/common/repository/base.repository';
import { PlanAccessService } from 'src/common/access/plan-access.service';
import type { PlanSnapshot } from 'src/common/access/plan-data.service';
import { UserPayload } from 'src/common/types/user-payload';
import { buildWhere, isUniqueViolation } from 'src/common/zod/list.zod';
import { isApprover, isChairmanOrFc, isInClub } from 'src/common/utils/role';
import { ReviewItem } from './entities/review-item.entity';
import { ReviewComment } from './entities/review-comment.entity';
import { ReviewSubmission } from './entities/review-submission.entity';
import { ReviewDecision, ReviewTargetType, SubmissionStatus } from './enums/review.enum';
import { isRecordFieldOf, listTargets, REVIEWABLE_FIELDS } from './review-state';
import { ReviewSubmissionService } from './review-submission.service';
import {
  BulkReviewItemsBody,
  CommentListQuery,
  CreateCommentBody,
  DecisionInput,
  PatchCommentBody,
  ReviewItemListQuery,
  UpsertReviewItemBody,
} from './review.dto';

export class ReviewItemRepository extends BaseRepository<ReviewItem> {}
export class ReviewCommentRepository extends BaseRepository<ReviewComment> {}

@Injectable()
export class ReviewItemService {
  constructor(
    private readonly reviewItemRepository: ReviewItemRepository,
    @InjectRepository(ReviewSubmission) private readonly submissionRepository: Repository<ReviewSubmission>,
    private readonly submissionService: ReviewSubmissionService,
    private readonly access: PlanAccessService,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(query: ReviewItemListQuery, user: UserPayload): Promise<PaginationResult<ReviewItem>> {
    this.access.requireParentFilter(Boolean(query.submissionId || query.ids), 'submissionId or ids');
    const where = buildWhere<ReviewItem>(query, {
      idLists: ['submissionId', 'targetId', 'carriedFromId', 'resolvedInSubmissionId', 'decidedById', 'clubResolvedById'],
      equals: ['targetType', 'fieldName', 'decision', 'comment'],
    });
    if (query.decidedAt) where.decidedAt = new Date(query.decidedAt);
    const submissionIds =
      query.submissionId ??
      [...new Set((await this.reviewItemRepository.findBy({ id: In(query.ids!) })).map((i) => i.submissionId))];
    where.submissionId = In(await readableSubmissionIds(this.submissionRepository, this.access, submissionIds, user));
    return this.reviewItemRepository.findWithPagination({ where, order: { createdAt: 'ASC' }, page: query.page, limit: query.limit });
  }

  async upsert(body: UpsertReviewItemBody, user: UserPayload): Promise<ReviewItem> {
    const { submissionId, ...decision } = body;
    const [saved] = await this.write(submissionId, [decision], user);
    return saved;
  }

  async bulk(body: BulkReviewItemsBody, user: UserPayload): Promise<ReviewItem[]> {
    return this.write(body.submissionId, body.items, user);
  }

  /** Undo a decision. */
  async remove(id: string, user: UserPayload): Promise<void> {
    if (!isApprover(user)) throw new ForbiddenException('Only the Chairman reviews plans');
    const item = await this.reviewItemRepository.findOneBy({ id });
    if (!item) throw new NotFoundException('Review item not found');
    const submission = await this.submissionService.findOne(item.submissionId, user);
    if (submission.status !== SubmissionStatus.IN_REVIEW && submission.status !== SubmissionStatus.PENDING) {
      throw new ConflictException('This submission is already closed');
    }
    await this.reviewItemRepository.delete({ id });
  }

  /**
   * The club marks a change request as fixed (or not) on its side. Only members of the plan's club,
   * only on the latest round of the plan, only on a change request.
   */
  async setClubResolution(id: string, resolved: boolean, user: UserPayload): Promise<ReviewItem> {
    const item = await this.reviewItemRepository.findOneBy({ id });
    if (!item) throw new NotFoundException('Review item not found');
    const submission = await this.submissionService.findOne(item.submissionId, user);
    const plan = await this.access.getReadablePlan(submission.budgetPlanId, user);
    if (!user.clubId || user.clubId !== plan.clubId) throw new ForbiddenException('Only the club can mark its fixes');
    if (plan.latestSubmissionId !== submission.id) throw new ConflictException('Only the latest round can be worked on');
    if (item.decision !== ReviewDecision.CHANGE_REQUESTED) throw new UnprocessableEntityException('Only a change request can be marked as resolved');
    item.clubResolvedAt = resolved ? new Date() : null;
    item.clubResolvedById = resolved ? user.userId : null;
    return this.reviewItemRepository.save(item);
  }

  private async write(submissionId: string, decisions: DecisionInput[], user: UserPayload): Promise<ReviewItem[]> {
    if (!isApprover(user)) throw new ForbiddenException('Only the Chairman reviews plans');
    const submission = await this.submissionService.findOne(submissionId, user);
    const targets = new Set(listTargets(submission.snapshot as PlanSnapshot).map((t) => `${t.targetType}:${t.targetId}`));
    for (const d of decisions) {
      if (!targets.has(`${d.targetType}:${d.targetId}`)) {
        throw new UnprocessableEntityException(`${d.targetType} ${d.targetId} is not in this submission`);
      }
      const recordField =
        d.fieldName && d.targetType === ReviewTargetType.EVENT && isRecordFieldOf(submission.snapshot as PlanSnapshot, d.targetId, d.fieldName);
      if (d.fieldName && !recordField && !REVIEWABLE_FIELDS[d.targetType]?.includes(d.fieldName)) {
        throw new UnprocessableEntityException(`${d.fieldName} is not a reviewable field of ${d.targetType}`);
      }
      if (d.fieldName && d.decision !== ReviewDecision.CHANGE_REQUESTED) {
        throw new UnprocessableEntityException('A field can only receive a change request');
      }
    }

    try {
      return await this.dataSource.transaction(async (manager) => {
        await this.submissionService.ensureInReview(submission, user, manager);
        const saved: ReviewItem[] = [];
        for (const d of decisions) saved.push(await this.saveDecision(manager, submissionId, d, user));
        return saved;
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Decision saved twice at the same time, retry');
      throw error;
    }
  }

  private async saveDecision(manager: EntityManager, submissionId: string, d: DecisionInput, user: UserPayload): Promise<ReviewItem> {
    const repo = manager.getRepository(ReviewItem);
    const fieldName = d.fieldName ?? null;
    const existing = await repo.findOneBy({
      submissionId,
      targetType: d.targetType,
      targetId: d.targetId,
      fieldName: fieldName === null ? IsNull() : fieldName,
    });
    // Approving the whole object clears its field-level change requests (approve wins).
    if (fieldName === null && d.decision === ReviewDecision.APPROVED) {
      await repo.delete({ submissionId, targetType: d.targetType, targetId: d.targetId, fieldName: Not(IsNull()) });
    }
    const row = existing ?? repo.create({ submissionId, targetType: d.targetType, targetId: d.targetId, fieldName });
    row.decision = d.decision;
    row.comment = d.comment ?? null;
    row.carriedFromId = null;
    row.decidedById = user.userId;
    row.decidedAt = new Date();
    return repo.save(row);
  }
}

@Injectable()
export class ReviewCommentService {
  constructor(
    private readonly commentRepository: ReviewCommentRepository,
    @InjectRepository(ReviewSubmission) private readonly submissionRepository: Repository<ReviewSubmission>,
    @InjectRepository(ReviewItem) private readonly reviewItemRepository: Repository<ReviewItem>,
    private readonly submissionService: ReviewSubmissionService,
    private readonly access: PlanAccessService,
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
    return this.commentRepository.save(
      this.commentRepository.create({
        submissionId: submission.id,
        reviewItemId: body.reviewItemId ?? null,
        replyToId: body.replyToId ?? null,
        authorId: user.userId,
        body: body.body,
      }),
    );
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

async function readableSubmissionIds(
  repo: Repository<ReviewSubmission>,
  access: PlanAccessService,
  submissionIds: string[],
  user: UserPayload,
): Promise<string[]> {
  if (!submissionIds.length) return [];
  const rows = await repo.find({ where: { id: In(submissionIds) }, select: { id: true, budgetPlanId: true } });
  const plans = new Set(await access.readablePlanIds([...new Set(rows.map((r) => r.budgetPlanId))], user));
  return rows.filter((r) => plans.has(r.budgetPlanId)).map((r) => r.id);
}
