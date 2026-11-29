import { Injectable, ForbiddenException, NotFoundException, ConflictException, UnprocessableEntityException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, In, EntityManager, IsNull, Not } from 'typeorm';
import { PlanAccessService } from 'src/common/access/plan-access.service';
import type { PlanSnapshot } from 'src/common/access/plan-data.service';
import { PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { isApprover } from 'src/common/utils/role';
import { buildWhere, isUniqueViolation } from 'src/common/zod/list.zod';
import { ReviewItemListQuery } from '../dto/queries/review-item-list-query.dto';
import { BulkReviewItemsBody } from '../dto/requests/bulk-review-items-body.dto';
import { UpsertReviewItemBody, DecisionInput } from '../dto/requests/upsert-review-item-body.dto';
import { ReviewItem } from '../entities/review-item.entity';
import { ReviewSubmission } from '../entities/review-submission.entity';
import { SubmissionStatus, ReviewDecision, ReviewTargetType } from '../enums/review.enum';
import { ReviewItemRepository } from '../repositories/review-item.repository';
import { listTargets, isRecordFieldOf, REVIEWABLE_FIELDS } from './review-state';
import { ReviewSubmissionService } from './review-submission.service';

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
    // the plan, or the ad-hoc request, the round belongs to
    const owner = submission.adhocRequestId
      ? await this.access.getReadableAdhoc(submission.adhocRequestId, user)
      : await this.access.getReadablePlan(submission.budgetPlanId!, user);
    if (!user.clubId || user.clubId !== owner.clubId) throw new ForbiddenException('Only the club can mark its fixes');
    if (owner.latestSubmissionId !== submission.id) throw new ConflictException('Only the latest round can be worked on');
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

export async function readableSubmissionIds(
  repo: Repository<ReviewSubmission>,
  access: PlanAccessService,
  submissionIds: string[],
  user: UserPayload,
): Promise<string[]> {
  if (!submissionIds.length) return [];
  const rows = await repo.find({ where: { id: In(submissionIds) }, select: { id: true, budgetPlanId: true, adhocRequestId: true } });
  return access.readableSubmissionIds(rows, user);
}
