import {
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { createZodDto } from 'nestjs-zod';
import { EntityManager, In, IsNull, Not, Repository } from 'typeorm';
import { z } from 'zod';
import { BaseRepository, PaginationResult } from 'src/common/repository/base.repository';
import { repositoryProvider } from 'src/common/repository/repository.provider';
import { PlanAccessService } from 'src/common/access/plan-access.service';
import { PlanContent, PlanDataService } from 'src/common/access/plan-data.service';
import { diffSnapshots, SnapshotChange } from 'src/common/access/snapshot-diff';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { UserPayload } from 'src/common/types/user-payload';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { buildWhere, timestampFilterShape } from 'src/common/zod/list.zod';
import { isChairmanOrFc, isInClub } from 'src/common/utils/role';
import { operationRange } from 'src/common/utils/fiscal-year';
import { COUNTED_STATUSES } from 'src/common/budget/budget';
import { BudgetPlan } from './entities/budget-plan.entity';
import { BudgetPlanStatus } from './enums/budget-plan-status.enum';
import { FiscalYear } from '../fiscal-year/entities/fiscal-year.entity';
import { Club } from '../club/entities/club.entity';
import { ClubStatus } from '../club/enums/club-status.enum';
import { ReviewSubmission } from '../review/entities/review-submission.entity';

// ─── DTOs ───────────────────────────────────────────────────────────────────

export const budgetPlanListQuerySchema = z.object({
  ...paginationQueryShape,
  ids: uuidList.optional(),
  code: z.string().optional(),
  clubId: uuidList.optional(),
  fiscalYearId: uuidList.optional(),
  status: z.enum(BudgetPlanStatus).optional(),
  hasPendingAdjustment: z.stringbool().optional(),
  latestSubmissionId: uuidList.optional(),
  approvedSubmissionId: uuidList.optional(),
  approvedTotal: z.coerce.number().optional(),
  ...timestampFilterShape,
});
export type BudgetPlanListQuery = z.infer<typeof budgetPlanListQuerySchema>;
export class BudgetPlanListQueryDto extends createZodDto(budgetPlanListQuerySchema) {}

export const planDiffQuerySchema = z.object({ against: z.enum(['approved', 'latest']).default('approved') });
export class PlanDiffQueryDto extends createZodDto(planDiffQuerySchema) {}

export type ValidationIssue = { targetType: 'PLAN' | 'EVENT' | 'ITEM'; targetId: string; message: string };

// ─── Service ────────────────────────────────────────────────────────────────

export class BudgetPlanRepository extends BaseRepository<BudgetPlan> {}

@Injectable()
export class BudgetPlanService {
  constructor(
    private readonly planRepository: BudgetPlanRepository,
    @InjectRepository(FiscalYear) private readonly fiscalYearRepository: Repository<FiscalYear>,
    @InjectRepository(Club) private readonly clubRepository: Repository<Club>,
    @InjectRepository(ReviewSubmission) private readonly submissionRepository: Repository<ReviewSubmission>,
    private readonly access: PlanAccessService,
    private readonly planData: PlanDataService,
  ) {}

  async findAll(query: BudgetPlanListQuery, user: UserPayload): Promise<PaginationResult<BudgetPlan>> {
    const where = buildWhere<BudgetPlan>(query, {
      idLists: ['clubId', 'fiscalYearId', 'latestSubmissionId', 'approvedSubmissionId'],
      equals: ['code', 'status', 'hasPendingAdjustment', 'approvedTotal'],
    });
    // Access scope always wins over the filters.
    if (isInClub(user)) where.clubId = user.clubId ?? IsNull();
    else if (isChairmanOrFc(user)) where.latestSubmissionId = query.latestSubmissionId ? where.latestSubmissionId : Not(IsNull());
    else where.id = In([]);
    return this.planRepository.findWithPagination({ where, order: { code: 'ASC' }, page: query.page, limit: query.limit });
  }

  findOne(id: string, user: UserPayload): Promise<BudgetPlan> {
    return this.access.getReadablePlan(id, user);
  }

  async summary(id: string, user: UserPayload) {
    const plan = await this.access.getReadablePlan(id, user);
    const content = await this.planData.load(plan.id);
    const fiscalYear = await this.fiscalYearRepository.findOneByOrFail({ id: plan.fiscalYearId });
    return {
      budgetPlanId: plan.id,
      ...this.planData.budget(content),
      approvedTotal: plan.approvedTotal,
      targetBudgetPool: fiscalYear.targetBudgetPool,
      eventCount: content.events.length,
      annualPurchaseCount: content.annualPurchases.length,
    };
  }

  async validation(id: string, user: UserPayload): Promise<{ valid: boolean; errors: ValidationIssue[] }> {
    const plan = await this.access.getReadablePlan(id, user);
    const errors = await this.validate(await this.planData.load(plan.id));
    return { valid: errors.length === 0, errors };
  }

  /** Live plan vs the approved baseline (preparing an adjustment) or vs the latest submission. */
  async diff(id: string, against: 'approved' | 'latest', user: UserPayload): Promise<{ baseSubmissionId: string | null; changes: SnapshotChange[] }> {
    const plan = await this.access.getReadablePlan(id, user);
    const baseId = against === 'approved' ? plan.approvedSubmissionId : plan.latestSubmissionId;
    const base = baseId ? await this.submissionRepository.findOneBy({ id: baseId }) : null;
    const live = this.planData.snapshot(await this.planData.load(plan.id));
    return { baseSubmissionId: baseId, changes: diffSnapshots((base?.snapshot as any) ?? null, live) };
  }

  /** Rules checked before a submit (also used by POST /review-submissions). */
  async validate(content: PlanContent): Promise<ValidationIssue[]> {
    const issues: ValidationIssue[] = [];
    const fiscalYear = await this.fiscalYearRepository.findOneByOrFail({ id: content.plan.fiscalYearId });
    const range = operationRange(fiscalYear);
    if (!content.events.length && !content.annualPurchases.length) {
      issues.push({ targetType: 'PLAN', targetId: content.plan.id, message: 'The plan has no event and no annual purchase' });
    }
    for (const event of content.events) {
      const dates = content.occurrences.filter((o) => o.eventId === event.id && COUNTED_STATUSES.has(o.status));
      const items = content.items.filter((i) => i.eventId === event.id);
      if (!dates.length) issues.push({ targetType: 'EVENT', targetId: event.id, message: `"${event.title}" has no planned date` });
      if (event.startDate < range.from || event.endDate > range.to) {
        issues.push({ targetType: 'EVENT', targetId: event.id, message: `"${event.title}" is outside FY${fiscalYear.year}` });
      }
      if (!items.length) issues.push({ targetType: 'EVENT', targetId: event.id, message: `"${event.title}" has no budget item` });
      const dateIds = new Set(dates.map((d) => d.id));
      for (const item of items) {
        if (!content.selections.some((s) => s.itemId === item.id && dateIds.has(s.occurrenceId))) {
          issues.push({ targetType: 'ITEM', targetId: item.id, message: `"${item.name}" is not used on any planned date of "${event.title}"` });
        }
      }
    }
    return issues;
  }

  /**
   * Every ACTIVE club gets a DRAFT plan for the fiscal year (idempotent). Used by the
   * year-rollover job and the daily reconcile job.
   */
  async ensurePlans(fiscalYear: FiscalYear, manager?: EntityManager): Promise<number> {
    const m = manager ?? this.planRepository.manager;
    const clubs = await m.getRepository(Club).findBy({ status: ClubStatus.ACTIVE });
    const existing = await m.getRepository(BudgetPlan).findBy({ fiscalYearId: fiscalYear.id });
    const has = new Set(existing.map((p) => p.clubId));
    const usedCodes = new Set(existing.map((p) => p.code));
    const missing = clubs.filter((c) => !has.has(c.id));
    for (const club of missing) {
      const code = uniqueCode(fiscalYear.year, club.name, usedCodes);
      usedCodes.add(code);
      await m.getRepository(BudgetPlan).insert({
        code,
        clubId: club.id,
        fiscalYearId: fiscalYear.id,
        status: BudgetPlanStatus.DRAFT,
      });
    }
    return missing.length;
  }
}

/** BP-2027-BAD from "Badminton Club"; adds a number on collision. */
function uniqueCode(year: number, clubName: string, used: Set<string>): string {
  const letters = clubName.replace(/club/i, '').replace(/[^a-z]/gi, '').toUpperCase().slice(0, 3) || 'CLB';
  let code = `BP-${year}-${letters}`;
  for (let i = 2; used.has(code); i++) code = `BP-${year}-${letters}${i}`;
  return code;
}

// ─── Controller / module ────────────────────────────────────────────────────

@Controller('budget-plans')
export class BudgetPlanController {
  constructor(private readonly planService: BudgetPlanService) {}

  @Get()
  async findAll(@Query() query: BudgetPlanListQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const result = await this.planService.findAll(query, user);
    return { message: 'Get budget plan list successfully', data: { budgetPlans: result.data, pagination: result.pagination } };
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Get budget plan successfully', data: { budgetPlan: await this.planService.findOne(id, user) } };
  }

  @Get(':id/summary')
  async summary(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Get budget plan summary successfully', data: { summary: await this.planService.summary(id, user) } };
  }

  @Get(':id/validation')
  async validation(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Validate budget plan successfully', data: { validation: await this.planService.validation(id, user) } };
  }

  @Get(':id/diff')
  async diff(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PlanDiffQueryDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    const against = (query as unknown as { against: 'approved' | 'latest' }).against;
    return { message: 'Get budget plan diff successfully', data: { diff: await this.planService.diff(id, against, user) } };
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([BudgetPlan, FiscalYear, Club, ReviewSubmission])],
  controllers: [BudgetPlanController],
  providers: [repositoryProvider(BudgetPlanRepository, BudgetPlan), BudgetPlanService],
  exports: [BudgetPlanService],
})
export class BudgetPlanModule {}

export { NotFoundException };
