import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { UserPayload } from 'src/common/types/user-payload';
import { isChairmanOrFc } from 'src/common/utils/role';
import { AdhocRequest } from '../../adhoc-request/entities/adhoc-request.entity';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { ReviewSubmission } from '../../review/entities/review-submission.entity';
import { SubmissionStatus } from '../../review/enums/review.enum';
import { AllocationQuery } from '../dto/queries/allocation-query.dto';
import { FiscalYear } from '../entities/fiscal-year.entity';

export type AllocationKind = 'PLAN' | 'ADJUSTMENT' | 'ADHOC';

/** One line of the budget handed out: ids only (the client resolves names). */
export type AllocationRow = {
  submissionId: string;
  kind: AllocationKind;
  clubId: string;
  budgetPlanId: string | null;
  adhocRequestId: string | null;
  approvedAt: Date | null;
  amount: number;
};

/**
 * Calculation endpoint: what a fiscal year has handed out, from approved rounds only.
 * - a plan's first approved round counts its whole total,
 * - each later approved round (resubmit / adjustment) counts the change vs the previous approved total,
 * - an approved ad-hoc request counts its total.
 * Rows newest first, paged; the summary covers the whole year.
 */
@Injectable()
export class FiscalYearAllocationService {
  constructor(
    @InjectRepository(FiscalYear) private readonly fiscalYearRepository: Repository<FiscalYear>,
    @InjectRepository(BudgetPlan) private readonly planRepository: Repository<BudgetPlan>,
    @InjectRepository(AdhocRequest) private readonly adhocRepository: Repository<AdhocRequest>,
    @InjectRepository(ReviewSubmission) private readonly submissionRepository: Repository<ReviewSubmission>,
  ) {}

  async allocation(id: string, query: AllocationQuery, user: UserPayload) {
    if (!isChairmanOrFc(user)) throw new ForbiddenException('Only the Chairman / FC see the budget allocation');
    const fiscalYear = await this.fiscalYearRepository.findOneBy({ id });
    if (!fiscalYear) throw new NotFoundException('Fiscal year not found');

    const [plans, requests] = await Promise.all([
      this.planRepository.find({ where: { fiscalYearId: id }, select: { id: true, clubId: true } }),
      this.adhocRepository.find({ where: { fiscalYearId: id }, select: { id: true, clubId: true } }),
    ]);
    const clubOfPlan = new Map(plans.map((p) => [p.id, p.clubId]));
    const clubOfRequest = new Map(requests.map((r) => [r.id, r.clubId]));
    // no snapshot: only the columns the calculation needs
    const select = { id: true, budgetPlanId: true, adhocRequestId: true, sequenceNo: true, snapshotTotal: true, reviewedAt: true } as const;
    const [planRounds, adhocRounds] = await Promise.all([
      plans.length
        ? this.submissionRepository.find({ where: { budgetPlanId: In(plans.map((p) => p.id)), status: SubmissionStatus.APPROVED }, select, order: { sequenceNo: 'ASC' } })
        : [],
      requests.length
        ? this.submissionRepository.find({ where: { adhocRequestId: In(requests.map((r) => r.id)), status: SubmissionStatus.APPROVED }, select })
        : [],
    ]);

    const rows: AllocationRow[] = [];
    const previous = new Map<string, number>();
    for (const r of planRounds) {
      const before = previous.get(r.budgetPlanId!);
      rows.push({
        submissionId: r.id,
        kind: before === undefined ? 'PLAN' : 'ADJUSTMENT',
        clubId: clubOfPlan.get(r.budgetPlanId!)!,
        budgetPlanId: r.budgetPlanId,
        adhocRequestId: null,
        approvedAt: r.reviewedAt,
        amount: before === undefined ? r.snapshotTotal : r.snapshotTotal - before,
      });
      previous.set(r.budgetPlanId!, r.snapshotTotal);
    }
    for (const r of adhocRounds) {
      rows.push({
        submissionId: r.id,
        kind: 'ADHOC',
        clubId: clubOfRequest.get(r.adhocRequestId!)!,
        budgetPlanId: null,
        adhocRequestId: r.adhocRequestId,
        approvedAt: r.reviewedAt,
        amount: r.snapshotTotal,
      });
    }
    rows.sort((a, b) => (b.approvedAt?.getTime() ?? 0) - (a.approvedAt?.getTime() ?? 0));

    const allocated = rows.reduce((sum, r) => sum + r.amount, 0);
    const pool = Number(fiscalYear.targetBudgetPool ?? 0);
    return {
      summary: { pool, allocated, remaining: pool - allocated },
      rows: rows.slice((query.page - 1) * query.limit, query.page * query.limit),
      pagination: { page: query.page, limit: query.limit, total: rows.length, totalPages: Math.ceil(rows.length / query.limit) },
    };
  }
}
