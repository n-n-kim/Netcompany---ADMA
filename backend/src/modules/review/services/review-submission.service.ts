import { Injectable, NotFoundException, ForbiddenException, ConflictException, UnprocessableEntityException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsSelect, Repository, DataSource, Not, IsNull, In, EntityManager } from 'typeorm';
import { PlanAccessService } from 'src/common/access/plan-access.service';
import { PlanDataService, PlanSnapshot } from 'src/common/access/plan-data.service';
import { ApprovalState } from 'src/common/enums/approval-state.enum';
import { PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { todayVn } from 'src/common/utils/fiscal-year';
import { isChairmanOrFc, isClubOwner, isApprover } from 'src/common/utils/role';
import { buildWhere } from 'src/common/zod/list.zod';
import { AnnualPurchaseItem } from '../../annual-purchase/entities/annual-purchase-item.entity';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { BudgetPlanStatus } from '../../budget-plan/enums/budget-plan-status.enum';
import { BudgetPlanService } from '../../budget-plan/services/budget-plan.service';
import { Event } from '../../event/entities/event.entity';
import { FiscalYear } from '../../fiscal-year/entities/fiscal-year.entity';
import { FiscalYearStatus } from '../../fiscal-year/enums/fiscal-year-status.enum';
import { Item } from '../../item/entities/item.entity';
import { SubmissionListQuery } from '../dto/queries/submission-list-query.dto';
import { CreateSubmissionBody } from '../dto/requests/create-submission-body.dto';
import { RejectBody } from '../dto/requests/reject-body.dto';
import { ReviewItem } from '../entities/review-item.entity';
import { ReviewSubmission } from '../entities/review-submission.entity';
import { SubmissionStatus, SubmitType, ReviewDecision } from '../enums/review.enum';
import { ReviewSubmissionRepository } from '../repositories/review-submission.repository';
import { restoreFromSnapshot } from './restore-snapshot';
import { reviewState, carriableApprovals } from './review-state';

/** Every column but the (large) snapshot: used by lists. */
export const LIST_SELECT: FindOptionsSelect<ReviewSubmission> = {
  id: true,
  budgetPlanId: true,
  sequenceNo: true,
  submitType: true,
  status: true,
  baseSubmissionId: true,
  snapshotTotal: true,
  deltaTotal: true,
  clubNote: true,
  submittedById: true,
  submittedAt: true,
  reviewedById: true,
  reviewedAt: true,
  decisionNote: true,
  createdAt: true,
  updatedAt: true,
};

export const OPEN = [SubmissionStatus.PENDING, SubmissionStatus.IN_REVIEW];

@Injectable()
export class ReviewSubmissionService {
  constructor(
    private readonly submissionRepository: ReviewSubmissionRepository,
    @InjectRepository(ReviewItem) private readonly reviewItemRepository: Repository<ReviewItem>,
    @InjectRepository(BudgetPlan) private readonly planRepository: Repository<BudgetPlan>,
    private readonly access: PlanAccessService,
    private readonly planData: PlanDataService,
    private readonly planService: BudgetPlanService,
    private readonly dataSource: DataSource,
  ) {}

  // ─── reads ────────────────────────────────────────────────────────────────

  async findAll(query: SubmissionListQuery, user: UserPayload): Promise<PaginationResult<ReviewSubmission>> {
    const where = buildWhere<ReviewSubmission>(query, {
      idLists: ['budgetPlanId', 'baseSubmissionId', 'submittedById', 'reviewedById'],
      equals: ['sequenceNo', 'submitType', 'status', 'snapshotTotal', 'deltaTotal', 'clubNote', 'decisionNote'],
    });
    if (query.submittedAt) where.submittedAt = new Date(query.submittedAt);
    if (query.reviewedAt) where.reviewedAt = new Date(query.reviewedAt);

    // Access scope: club members see their plan; Chairman / FC see every submitted plan.
    const planWhere: Record<string, unknown> = {};
    if (query.fiscalYearId) planWhere.fiscalYearId = query.fiscalYearId;
    if (isChairmanOrFc(user)) planWhere.latestSubmissionId = Not(IsNull());
    else planWhere.clubId = user.clubId ?? IsNull();
    const plans = await this.planRepository.find({ where: planWhere, select: { id: true } });
    const allowed = new Set(plans.map((p) => p.id));
    const asked = query.budgetPlanId ?? [...allowed];
    where.budgetPlanId = In(asked.filter((id) => allowed.has(id)));

    const [data, total] = await this.submissionRepository.findAndCount({
      where,
      select: LIST_SELECT,
      order: { submittedAt: 'DESC' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
    return { data, pagination: { total, page: query.page, limit: query.limit, totalPages: Math.ceil(total / query.limit) } };
  }

  async findOne(id: string, user: UserPayload): Promise<ReviewSubmission> {
    const submission = await this.submissionRepository.findOneBy({ id });
    if (!submission) throw new NotFoundException('Submission not found');
    await this.access.getReadablePlan(submission.budgetPlanId, user).catch(() => {
      throw new NotFoundException('Submission not found');
    });
    return submission;
  }

  /** Calculation: changes vs the base submission, the targets to decide and the progress. */
  async diff(id: string, user: UserPayload) {
    const submission = await this.findOne(id, user);
    const base = submission.baseSubmissionId
      ? await this.submissionRepository.findOneBy({ id: submission.baseSubmissionId })
      : null;
    const items = await this.reviewItemRepository.findBy({ submissionId: id });
    return {
      submissionId: id,
      baseSubmissionId: submission.baseSubmissionId,
      ...reviewState(submission.snapshot as PlanSnapshot, (base?.snapshot as PlanSnapshot) ?? null, items),
    };
  }

  // ─── club side ────────────────────────────────────────────────────────────

  /**
   * Submit the plan. The type follows the plan status:
   * DRAFT -> ORIGIN, CHANGES_REQUESTED -> RESUBMIT, APPROVED / OPERATING -> ADDITION.
   */
  async create(body: CreateSubmissionBody, user: UserPayload): Promise<ReviewSubmission> {
    if (!isClubOwner(user)) throw new ForbiddenException('Only the club owner can submit the plan');
    const created = await this.dataSource.transaction(async (manager) => {
      const plan = await manager.getRepository(BudgetPlan).findOne({ where: { id: body.budgetPlanId }, lock: { mode: 'pessimistic_write' } });
      if (!plan || plan.clubId !== user.clubId) throw new NotFoundException('Budget plan not found');
      const fiscalYear = await manager.getRepository(FiscalYear).findOneByOrFail({ id: plan.fiscalYearId });
      const submissions = manager.getRepository(ReviewSubmission);
      if (await submissions.exists({ where: { budgetPlanId: plan.id, status: In(OPEN) } })) {
        throw new ConflictException('A submission is already waiting for the Chairman');
      }

      const { submitType, baseId } = this.submitTypeOf(plan, fiscalYear);

      const content = await this.planData.load(plan.id, manager);
      const errors = await this.planService.validate(content);
      if (errors.length) throw new UnprocessableEntityException({ message: 'The plan is not ready to submit', errors });

      const snapshot = this.planData.snapshot(content);
      const base = baseId ? await submissions.findOneByOrFail({ id: baseId }) : null;
      if (submitType === SubmitType.ADDITION) {
        const changes = reviewState(snapshot, base!.snapshot as PlanSnapshot, []).changes;
        if (!changes.length) throw new UnprocessableEntityException('Nothing changed since the approved plan');
      }

      const last = await submissions.findOne({ where: { budgetPlanId: plan.id }, order: { sequenceNo: 'DESC' }, select: { id: true, sequenceNo: true } });
      const submission = await submissions.save(
        submissions.create({
          budgetPlanId: plan.id,
          sequenceNo: (last?.sequenceNo ?? 0) + 1,
          submitType,
          status: SubmissionStatus.PENDING,
          baseSubmissionId: baseId,
          snapshot: snapshot as unknown as Record<string, unknown>,
          snapshotTotal: snapshot.totals.grandTotal,
          deltaTotal: base ? snapshot.totals.grandTotal - Number(base.snapshotTotal) : null,
          submittedById: user.userId,
        }),
      );

      if (base) await this.carryOver(manager, submission, snapshot, base);

      if (submitType === SubmitType.ADDITION) plan.hasPendingAdjustment = true;
      else plan.status = BudgetPlanStatus.SUBMITTED;
      plan.latestSubmissionId = submission.id;
      await manager.getRepository(BudgetPlan).save(plan);
      return submission;
    });
    return created;
  }

  async withdraw(id: string, user: UserPayload): Promise<ReviewSubmission> {
    const submission = await this.findOne(id, user);
    const plan = await this.planRepository.findOneByOrFail({ id: submission.budgetPlanId });
    if (!isClubOwner(user) || plan.clubId !== user.clubId) throw new ForbiddenException('Only the club owner can withdraw');
    if (submission.status !== SubmissionStatus.PENDING) {
      throw new ConflictException('The Chairman has already started the review');
    }
    return this.dataSource.transaction(async (manager) => {
      submission.status = SubmissionStatus.WITHDRAWN;
      await manager.getRepository(ReviewSubmission).save(submission);
      // Back to where the plan was before this submit.
      if (submission.submitType === SubmitType.ADDITION) plan.hasPendingAdjustment = false;
      else plan.status = submission.submitType === SubmitType.ORIGIN ? BudgetPlanStatus.DRAFT : BudgetPlanStatus.CHANGES_REQUESTED;
      const previous = await manager.getRepository(ReviewSubmission).findOne({
        where: { budgetPlanId: plan.id, status: Not(SubmissionStatus.WITHDRAWN) },
        order: { sequenceNo: 'DESC' },
        select: { id: true },
      });
      plan.latestSubmissionId = previous?.id ?? null;
      await manager.getRepository(BudgetPlan).save(plan);
      return submission;
    });
  }

  // ─── chairman side ────────────────────────────────────────────────────────

  async startReview(id: string, user: UserPayload): Promise<ReviewSubmission> {
    if (!isApprover(user)) throw new ForbiddenException('Only the Chairman reviews plans');
    const submission = await this.findOne(id, user);
    return this.ensureInReview(submission, user, this.submissionRepository.manager);
  }

  /** Called by review-item writes too: a PENDING submission becomes IN_REVIEW on the first decision. */
  async ensureInReview(submission: ReviewSubmission, user: UserPayload, manager: EntityManager): Promise<ReviewSubmission> {
    if (submission.status === SubmissionStatus.IN_REVIEW) return submission;
    if (submission.status !== SubmissionStatus.PENDING) throw new ConflictException('This submission is already closed');
    submission.status = SubmissionStatus.IN_REVIEW;
    submission.reviewedById = user.userId;
    return manager.getRepository(ReviewSubmission).save(submission);
  }

  /**
   * Finish the review. Every target must be decided.
   * Any change request -> CHANGES_REQUESTED (club fixes and resubmits); all approved -> APPROVED.
   */
  async complete(id: string, user: UserPayload): Promise<ReviewSubmission> {
    if (!isApprover(user)) throw new ForbiddenException('Only the Chairman reviews plans');
    const submission = await this.findOne(id, user);
    const state = await this.diff(id, user);
    const pending = state.targets.filter((t) => t.decision === ReviewDecision.PENDING);
    if (pending.length) {
      throw new UnprocessableEntityException({
        message: `${pending.length} object(s) are not reviewed yet`,
        errors: pending.slice(0, 20).map((t) => `${t.targetType} "${t.label}" is not reviewed`),
      });
    }
    const hasRequests = state.progress.changeRequested > 0 || state.progress.rejected > 0;

    return this.dataSource.transaction(async (manager) => {
      await this.ensureInReview(submission, user, manager);
      const plan = await manager.getRepository(BudgetPlan).findOneByOrFail({ id: submission.budgetPlanId });
      submission.status = hasRequests ? SubmissionStatus.CHANGES_REQUESTED : SubmissionStatus.APPROVED;
      submission.reviewedById = user.userId;
      submission.reviewedAt = new Date();
      // Approving or sending change requests carries no note: only a rejection has a reason (reject()).
      submission.decisionNote = null;
      await manager.getRepository(ReviewSubmission).save(submission);

      if (submission.submitType === SubmitType.ADDITION) {
        plan.hasPendingAdjustment = false;
        // a refused adjustment keeps the club's edits so it can fix them and send again
      } else {
        plan.status = hasRequests ? BudgetPlanStatus.CHANGES_REQUESTED : BudgetPlanStatus.APPROVED;
      }
      if (!hasRequests) {
        plan.approvedSubmissionId = submission.id;
        plan.approvedTotal = submission.snapshotTotal;
        await this.markApproved(manager, plan.id);
      }
      await manager.getRepository(BudgetPlan).save(plan);
      return submission;
    });
  }

  /** ORIGIN / RESUBMIT: the plan is rejected for the year. ADDITION: the plan goes back to the approved baseline. */
  async reject(id: string, body: RejectBody, user: UserPayload): Promise<ReviewSubmission> {
    if (!isApprover(user)) throw new ForbiddenException('Only the Chairman reviews plans');
    const submission = await this.findOne(id, user);
    if (!OPEN.includes(submission.status)) throw new ConflictException('This submission is already closed');

    return this.dataSource.transaction(async (manager) => {
      const plan = await manager.getRepository(BudgetPlan).findOneByOrFail({ id: submission.budgetPlanId });
      submission.status = SubmissionStatus.REJECTED;
      submission.reviewedById = user.userId;
      submission.reviewedAt = new Date();
      submission.decisionNote = body.decisionNote;
      await manager.getRepository(ReviewSubmission).save(submission);

      if (submission.submitType === SubmitType.ADDITION) {
        const baseline = await manager.getRepository(ReviewSubmission).findOneByOrFail({ id: plan.approvedSubmissionId! });
        await restoreFromSnapshot(manager, plan.id, baseline.snapshot as PlanSnapshot);
        plan.hasPendingAdjustment = false;
      } else {
        plan.status = BudgetPlanStatus.REJECTED;
      }
      await manager.getRepository(BudgetPlan).save(plan);
      return submission;
    });
  }

  // ─── helpers ──────────────────────────────────────────────────────────────

  private submitTypeOf(plan: BudgetPlan, fiscalYear: FiscalYear): { submitType: SubmitType; baseId: string | null } {
    const today = todayVn();
    if (plan.status === BudgetPlanStatus.DRAFT || plan.status === BudgetPlanStatus.CHANGES_REQUESTED) {
      if (fiscalYear.status !== FiscalYearStatus.PLANNING) {
        throw new ConflictException('The Chairman has not opened this fiscal year for submission yet');
      }
      if (plan.status === BudgetPlanStatus.DRAFT) {
        if (today < fiscalYear.planningOpenDate) throw new ConflictException('The submission window is not open yet');
        if (today > fiscalYear.planningDeadlineDate) throw new ConflictException('The submission deadline has passed');
        return { submitType: SubmitType.ORIGIN, baseId: null };
      }
      return { submitType: SubmitType.RESUBMIT, baseId: plan.latestSubmissionId };
    }
    if ([BudgetPlanStatus.APPROVED, BudgetPlanStatus.OPERATING].includes(plan.status) && !plan.hasPendingAdjustment) {
      if (![FiscalYearStatus.PLANNING, FiscalYearStatus.OPERATING].includes(fiscalYear.status)) {
        throw new ConflictException('This fiscal year is closed');
      }
      return { submitType: SubmitType.ADDITION, baseId: plan.approvedSubmissionId };
    }
    throw new ConflictException(`A plan in status ${plan.status} cannot be submitted`);
  }

  /** Copy approvals of untouched objects; mark the base change requests as answered. */
  private async carryOver(
    manager: EntityManager,
    submission: ReviewSubmission,
    snapshot: PlanSnapshot,
    base: ReviewSubmission,
  ): Promise<void> {
    const repo = manager.getRepository(ReviewItem);
    const baseItems = await repo.findBy({ submissionId: base.id });
    const carried = carriableApprovals(snapshot, base.snapshot as PlanSnapshot, baseItems);
    if (carried.length) {
      await repo.insert(
        carried.map((item) => ({
          submissionId: submission.id,
          targetType: item.targetType as ReviewItem['targetType'],
          targetId: item.targetId,
          fieldName: null,
          decision: ReviewDecision.APPROVED,
          carriedFromId: item.id,
          decidedById: (item as ReviewItem).decidedById,
          decidedAt: (item as ReviewItem).decidedAt,
        })),
      );
    }
    if (submission.submitType === SubmitType.RESUBMIT) {
      await repo.update(
        { submissionId: base.id, decision: ReviewDecision.CHANGE_REQUESTED, resolvedInSubmissionId: IsNull() },
        { resolvedInSubmissionId: submission.id },
      );
    }
  }

  private async markApproved(manager: EntityManager, planId: string): Promise<void> {
    const toApprove = In([ApprovalState.DRAFT, ApprovalState.MODIFIED]);
    await manager.getRepository(Event).update({ budgetPlanId: planId, approvalState: toApprove }, { approvalState: ApprovalState.APPROVED });
    const events = await manager.getRepository(Event).find({ where: { budgetPlanId: planId }, select: { id: true } });
    if (events.length) {
      await manager
        .getRepository(Item)
        .update({ eventId: In(events.map((e) => e.id)), approvalState: toApprove }, { approvalState: ApprovalState.APPROVED });
    }
    await manager
      .getRepository(AnnualPurchaseItem)
      .update({ budgetPlanId: planId, approvalState: toApprove }, { approvalState: ApprovalState.APPROVED });
  }
}
