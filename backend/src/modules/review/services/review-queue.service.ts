import { Injectable, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import type { PlanSnapshot } from 'src/common/access/plan-data.service';
import { UserPayload } from 'src/common/types/user-payload';
import { currentYear } from 'src/common/utils/fiscal-year';
import { isChairmanOrFc } from 'src/common/utils/role';
import { RoleName } from 'src/common/enums/role-name.enum';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { Club } from '../../club/entities/club.entity';
import { User } from '../../user/entities/user.entity';
import { FiscalYear } from '../../fiscal-year/entities/fiscal-year.entity';
import { ReviewQueueQuery } from '../dto/queries/review-queue-query.dto';
import { ReviewItem } from '../entities/review-item.entity';
import { ReviewSubmission } from '../entities/review-submission.entity';
import { ReviewProgress, reviewState } from './review-state';

export type QueueStatus = 'PENDING_REVIEW' | 'IN_REVIEW' | 'CHANGES_REQUESTED' | 'APPROVED' | 'REJECTED' | 'NOT_SUBMITTED';
/** order of the queue: what needs the Chairman first */
const ORDER: Record<QueueStatus, number> = { PENDING_REVIEW: 0, IN_REVIEW: 1, CHANGES_REQUESTED: 2, APPROVED: 3, REJECTED: 4, NOT_SUBMITTED: 5 };

export type QueueRow = {
  /** where the plan stands in the queue */
  queueStatus: QueueStatus;
  ownerName: string | null;
  budgetPlanId: string;
  planCode: string;
  planStatus: string;
  hasPendingAdjustment: boolean;
  approvedTotal: number | null;
  clubId: string;
  clubName: string;
  latestSubmission: Omit<ReviewSubmission, 'snapshot' | 'budgetPlan' | 'baseSubmission' | 'submittedBy' | 'reviewedBy'> | null;
  progress: ReviewProgress | null;
  eventCount: number;
  annualPurchaseCount: number;
};

/**
 * Calculation endpoint for the Approval Queue: one row per club of the fiscal year
 * (plans never submitted are listed without content, so the Chairman sees who is missing).
 */
@Injectable()
export class ReviewQueueService {
  constructor(
    @InjectRepository(BudgetPlan) private readonly planRepository: Repository<BudgetPlan>,
    @InjectRepository(FiscalYear) private readonly fiscalYearRepository: Repository<FiscalYear>,
    @InjectRepository(Club) private readonly clubRepository: Repository<Club>,
    @InjectRepository(User) private readonly userRepository: Repository<User>,
    @InjectRepository(ReviewSubmission) private readonly submissionRepository: Repository<ReviewSubmission>,
    @InjectRepository(ReviewItem) private readonly reviewItemRepository: Repository<ReviewItem>,
  ) {}

  async queue(query: ReviewQueueQuery, user: UserPayload) {
    if (!isChairmanOrFc(user)) throw new ForbiddenException('Only the Chairman / FC see the approval queue');
    const fiscalYear = query.fiscalYearId
      ? await this.fiscalYearRepository.findOneBy({ id: query.fiscalYearId })
      : await this.fiscalYearRepository.findOneBy({ year: currentYear() + 1 });
    if (!fiscalYear) return { fiscalYear: null, rows: [], counts: {}, requestedTotal: 0, pagination: emptyPage(query) };

    const plans = await this.planRepository.find({ where: { fiscalYearId: fiscalYear.id }, order: { code: 'ASC' } });
    const clubs = plans.length ? await this.clubRepository.findBy({ id: In(plans.map((p) => p.clubId)) }) : [];
    const clubName = new Map(clubs.map((c) => [c.id, c.name]));
    // only the name, for the row and the search (no user entity in the response)
    const owners = plans.length
      ? await this.userRepository.find({ where: { clubId: In(plans.map((p) => p.clubId)), roleName: RoleName.CLUB_OWNER }, select: { clubId: true, name: true } })
      : [];
    const ownerName = new Map(owners.map((u) => [u.clubId, u.name]));
    const latestIds = plans.map((p) => p.latestSubmissionId).filter((id): id is string => Boolean(id));
    const latest = latestIds.length ? await this.submissionRepository.findBy({ id: In(latestIds) }) : [];
    const latestById = new Map(latest.map((s) => [s.id, s]));
    const baseIds = latest.map((s) => s.baseSubmissionId).filter((id): id is string => Boolean(id));
    const bases = baseIds.length ? await this.submissionRepository.findBy({ id: In(baseIds) }) : [];
    const baseById = new Map(bases.map((s) => [s.id, s]));
    const items = latestIds.length ? await this.reviewItemRepository.findBy({ submissionId: In(latestIds) }) : [];

    let rows: QueueRow[] = plans.map((plan) => {
      const submission = plan.latestSubmissionId ? latestById.get(plan.latestSubmissionId) : undefined;
      const snapshot = submission?.snapshot as PlanSnapshot | undefined;
      const base = submission?.baseSubmissionId ? (baseById.get(submission.baseSubmissionId)?.snapshot as PlanSnapshot) : null;
      const progress = snapshot
        ? reviewState(snapshot, base ?? null, items.filter((i) => i.submissionId === submission!.id)).progress
        : null;
      const { snapshot: _drop, ...submissionWithoutSnapshot } = submission ?? ({} as ReviewSubmission);
      const s = submission?.status;
      const queueStatus: QueueStatus =
        !s || s === 'WITHDRAWN'
          ? plan.status === 'APPROVED' || plan.status === 'OPERATING'
            ? 'APPROVED'
            : 'NOT_SUBMITTED'
          : s === 'PENDING'
            ? 'PENDING_REVIEW'
            : (s as QueueStatus);
      return {
        queueStatus,
        ownerName: ownerName.get(plan.clubId) ?? null,
        budgetPlanId: plan.id,
        planCode: plan.code,
        planStatus: plan.status,
        hasPendingAdjustment: plan.hasPendingAdjustment,
        approvedTotal: plan.approvedTotal,
        clubId: plan.clubId,
        clubName: clubName.get(plan.clubId) ?? '',
        latestSubmission: submission ? (submissionWithoutSnapshot as QueueRow['latestSubmission']) : null,
        progress,
        eventCount: snapshot?.events.length ?? 0,
        annualPurchaseCount: snapshot?.annualPurchases.length ?? 0,
      };
    });

    // counts and the requested total cover the whole year, whatever the filter / page
    const counts = rows.reduce<Record<string, number>>((acc, r) => {
      acc[r.queueStatus] = (acc[r.queueStatus] ?? 0) + 1;
      return acc;
    }, {});
    const requestedTotal = rows.reduce((sum, r) => sum + Number(r.latestSubmission?.snapshotTotal ?? 0), 0);

    if (query.status) rows = rows.filter((r) => r.queueStatus === query.status);
    if (query.q) {
      const q = query.q.toLowerCase();
      rows = rows.filter((r) => [r.clubName, r.planCode, r.ownerName ?? ''].some((x) => x.toLowerCase().includes(q)));
    }
    rows.sort((a, b) => ORDER[a.queueStatus] - ORDER[b.queueStatus] || a.clubName.localeCompare(b.clubName));
    const total = rows.length;
    const page = rows.slice((query.page - 1) * query.limit, query.page * query.limit);
    return {
      fiscalYear,
      rows: page,
      counts,
      requestedTotal,
      pagination: { total, page: query.page, limit: query.limit, totalPages: Math.ceil(total / query.limit) },
    };
  }
}

export function emptyPage(query: ReviewQueueQuery) {
  return { total: 0, page: query.page, limit: query.limit, totalPages: 0 };
}
