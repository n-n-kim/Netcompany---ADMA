import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { RoleName } from 'src/common/enums/role-name.enum';
import { ClubStatus } from 'src/modules/club/enums/club-status.enum';
import { ClubRepository } from 'src/modules/club/repositories/club.repository';
import { FiscalYearStatus } from 'src/modules/fiscal-year/enums/fiscal-year-status.enum';
import { FiscalYear } from 'src/modules/fiscal-year/entities/fiscal-year.entity';
import { FiscalYearRepository } from 'src/modules/fiscal-year/repositories/fiscal-year.repository';
import { User } from 'src/modules/user/entities/user.entity';
import { UserRepository } from 'src/modules/user/repositories/user.repository';
import {
  DataSource,
  EntityManager,
  ILike,
  QueryFailedError,
} from 'typeorm';
import {
  BudgetPlanCreateDto,
  BudgetPlanGroupInput,
} from '../dtos/requests/budget-plan-create.dto';
import { BudgetPlanDecisionDto } from '../dtos/requests/budget-plan-decision.dto';
import { BudgetPlanUpdateDto } from '../dtos/requests/budget-plan-update.dto';
import { BudgetPlanListQueryDto } from '../dtos/queries/budget-plan-list-query.dto';
import { BudgetPlanItemResponseDto } from '../dtos/responses/budget-plan-item-response.dto';
import { BudgetPlanGroup } from '../entities/budget-plan-group.entity';
import { BudgetPlanHistory } from '../entities/budget-plan-history.entity';
import {
  BudgetPlanItem,
  MonthlyAllocation,
} from '../entities/budget-plan-item.entity';
import { BudgetPlan } from '../entities/budget-plan.entity';
import { BudgetPlanDecision } from '../enums/budget-plan-decision.enum';
import { BudgetPlanGroupType } from '../enums/budget-plan-group-type.enum';
import { BudgetPlanHistoryEvent } from '../enums/budget-plan-history-event.enum';
import { BudgetPlanStatus } from '../enums/budget-plan-status.enum';
import { BudgetPlanType } from '../enums/budget-plan-type.enum';
import { BudgetPlanRepository } from '../repositories/budget-plan.repository';

type CreateDraftInput = Omit<BudgetPlanCreateDto, 'planType' | 'groups'> & {
  planType?: BudgetPlanType;
  groups?: BudgetPlanGroupInput[];
};

@Injectable()
export class BudgetPlansService {
  constructor(
    private readonly budgetPlanRepository: BudgetPlanRepository,
    private readonly userRepository: UserRepository,
    private readonly clubRepository: ClubRepository,
    private readonly fiscalYearRepository: FiscalYearRepository,
    private readonly dataSource: DataSource,
  ) {}

  async createDraft(
    actorId: string,
    dto: CreateDraftInput,
  ): Promise<BudgetPlanItemResponseDto> {
    const actor = await this.getActor(actorId);
    const targetClubId = this.resolveTargetClubId(actor, dto.clubId);
    const [club, fiscalYear, existingPlan] = await Promise.all([
      this.clubRepository.findOne({ where: { id: targetClubId } }),
      this.fiscalYearRepository.findOne({ where: { id: dto.fiscalYearId } }),
      this.budgetPlanRepository.findByClubAndFiscalYear(
        targetClubId,
        dto.fiscalYearId,
      ),
    ]);

    if (!club) {
      throw new NotFoundException(`Club with id ${targetClubId} not found`);
    }
    if (club.status !== ClubStatus.ACTIVE) {
      throw new BadRequestException(
        'Cannot create a budget plan for an inactive club',
      );
    }
    if (!fiscalYear) {
      throw new NotFoundException(
        `Fiscal year with id ${dto.fiscalYearId} not found`,
      );
    }

    this.assertFiscalYearAcceptsPlans(fiscalYear);
    if (existingPlan) {
      throw new ConflictException({
        message: 'This club already has a budget plan for the fiscal year',
        existingPlanId: existingPlan.id,
      });
    }

    const planType = dto.planType ?? BudgetPlanType.ANNUAL;
    const groups = dto.groups ?? [];
    const period = this.resolvePlanPeriod(
      planType,
      dto.startDate,
      dto.endDate,
      fiscalYear.startedDate,
      fiscalYear.endedDate,
    );
    this.assertGroupsFitPeriod(groups, period.startDate, period.endDate);
    const total = this.calculatePlanTotal(groups);
    const title =
      dto.title ?? `${club.name} — FY ${fiscalYear.year} Budget Plan`;

    try {
      const planId = await this.dataSource.transaction(async (manager) => {
        const plan = manager.create(BudgetPlan, {
          fiscalYearId: fiscalYear.id,
          clubId: club.id,
          title,
          description: dto.description ?? null,
          planType,
          startDate: period.startDate,
          endDate: period.endDate,
          currency: 'VND',
          status: BudgetPlanStatus.DRAFT,
          totalPlannedAmount: String(total),
          createdById: actor.id,
          submittedById: null,
          submittedAt: null,
          reviewedById: null,
          reviewedAt: null,
          reviewComment: null,
        });
        const savedPlan = await manager.save(plan);
        if (groups.length > 0) {
          await this.replaceStructure(manager, savedPlan.id, groups);
        }
        await this.writeHistory(manager, {
          planId: savedPlan.id,
          actor,
          eventType: BudgetPlanHistoryEvent.PLAN_CREATED,
          fromStatus: null,
          toStatus: BudgetPlanStatus.DRAFT,
          afterData: {
            title,
            planType,
            groupCount: groups.length,
            itemCount: this.countItems(groups),
            totalPlannedAmount: String(total),
          },
        });
        return savedPlan.id;
      });

      return this.getById(actorId, planId);
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        const duplicate =
          await this.budgetPlanRepository.findByClubAndFiscalYear(
            targetClubId,
            dto.fiscalYearId,
          );
        throw new ConflictException({
          message: 'This club already has a budget plan for the fiscal year',
          existingPlanId: duplicate?.id,
        });
      }
      throw error;
    }
  }

  async list(actorId: string, query: BudgetPlanListQueryDto) {
    const actor = await this.getActor(actorId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: Record<string, unknown> = {};

    if (query.status) where.status = query.status;
    if (query.planType) where.planType = query.planType;
    if (query.fiscalYearId) where.fiscalYearId = query.fiscalYearId;
    if (query.clubId) where.clubId = query.clubId;
    if (query.search) where.title = ILike(`%${query.search}%`);

    if (
      actor.roleName === RoleName.CLUB_OWNER ||
      actor.roleName === RoleName.CONTRIBUTOR
    ) {
      if (!actor.clubId) {
        throw new ForbiddenException('User is not assigned to a club');
      }
      if (query.clubId && query.clubId !== actor.clubId) {
        throw new ForbiddenException('Cannot view plans from another club');
      }
      where.clubId = actor.clubId;
    }

    const [plans, total] = await this.budgetPlanRepository.findAndCount({
      where,
      relations: { club: true, fiscalYear: true, groups: { items: true } },
      order: { updatedAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      budgetPlans: plans.map((plan) => this.mapToItemResponse(plan)),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getById(
    actorId: string,
    planId: string,
  ): Promise<BudgetPlanItemResponseDto> {
    const actor = await this.getActor(actorId);
    const plan = await this.budgetPlanRepository.findDetailById(planId);
    if (!plan) throw new NotFoundException('Budget plan not found');
    this.assertCanView(actor, plan);
    return this.mapToItemResponse(plan);
  }

  async updateDraft(
    actorId: string,
    planId: string,
    dto: BudgetPlanUpdateDto,
  ): Promise<BudgetPlanItemResponseDto> {
    const actor = await this.getActor(actorId);

    await this.dataSource.transaction(async (manager) => {
      const plan = await manager.findOne(BudgetPlan, {
        where: { id: planId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!plan) throw new NotFoundException('Budget plan not found');
      const fiscalYear = await manager.findOne(FiscalYear, {
        where: { id: plan.fiscalYearId },
      });
      if (!fiscalYear) throw new NotFoundException('Fiscal year not found');
      this.assertCanEdit(actor, plan);
      this.assertEditableStatus(plan.status);
      if (plan.version !== dto.version) {
        throw new ConflictException(
          'This draft was updated by another user. Refresh before saving.',
        );
      }

      const period = this.resolvePlanPeriod(
        dto.planType,
        dto.startDate ?? undefined,
        dto.endDate ?? undefined,
        fiscalYear.startedDate,
        fiscalYear.endedDate,
      );
      this.assertGroupsFitPeriod(dto.groups, period.startDate, period.endDate);
      const total = this.calculatePlanTotal(dto.groups);
      plan.title = dto.title;
      plan.description = dto.description ?? null;
      plan.planType = dto.planType;
      plan.startDate = period.startDate;
      plan.endDate = period.endDate;
      plan.totalPlannedAmount = String(total);
      plan.reviewComment = null;
      await manager.save(plan);
      await this.replaceStructure(manager, plan.id, dto.groups);
      await this.writeHistory(manager, {
        planId: plan.id,
        actor,
        eventType: BudgetPlanHistoryEvent.PLAN_UPDATED,
        fromStatus: plan.status,
        toStatus: plan.status,
        afterData: {
          version: plan.version + 1,
          groupCount: dto.groups.length,
          itemCount: this.countItems(dto.groups),
          totalPlannedAmount: String(total),
        },
      });
    });

    return this.getById(actorId, planId);
  }

  async submit(
    actorId: string,
    planId: string,
  ): Promise<BudgetPlanItemResponseDto> {
    const actor = await this.getActor(actorId);

    await this.dataSource.transaction(async (manager) => {
      const plan = await manager.findOne(BudgetPlan, {
        where: { id: planId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!plan) throw new NotFoundException('Budget plan not found');
      const [fiscalYear, groups] = await Promise.all([
        manager.findOne(FiscalYear, { where: { id: plan.fiscalYearId } }),
        manager.find(BudgetPlanGroup, {
          where: { budgetPlanId: plan.id },
          relations: { items: true },
          order: { sortOrder: 'ASC', items: { sortOrder: 'ASC' } },
        }),
      ]);
      if (!fiscalYear) throw new NotFoundException('Fiscal year not found');
      plan.fiscalYear = fiscalYear;
      plan.groups = groups;
      this.assertCanEdit(actor, plan);
      this.assertEditableStatus(plan.status);
      this.assertFiscalYearAcceptsPlans(plan.fiscalYear);
      this.assertReadyForSubmission(plan);

      const fromStatus = plan.status;
      plan.status = BudgetPlanStatus.SUBMITTED;
      plan.submittedById = actor.id;
      plan.submittedAt = new Date();
      plan.reviewedById = null;
      plan.reviewedAt = null;
      plan.reviewComment = null;
      await manager.save(plan);
      await this.writeHistory(manager, {
        planId: plan.id,
        actor,
        eventType: BudgetPlanHistoryEvent.PLAN_SUBMITTED,
        fromStatus,
        toStatus: BudgetPlanStatus.SUBMITTED,
        afterData: {
          submittedAt: plan.submittedAt.toISOString(),
          totalPlannedAmount: plan.totalPlannedAmount,
        },
      });
    });

    return this.getById(actorId, planId);
  }

  async decide(
    actorId: string,
    planId: string,
    dto: BudgetPlanDecisionDto,
  ): Promise<BudgetPlanItemResponseDto> {
    const actor = await this.getActor(actorId);
    if (actor.roleName !== RoleName.CHAIRMAN) {
      throw new ForbiddenException('Only Chairman can review budget plans');
    }

    await this.dataSource.transaction(async (manager) => {
      const plan = await manager.findOne(BudgetPlan, {
        where: { id: planId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!plan) throw new NotFoundException('Budget plan not found');
      if (plan.status !== BudgetPlanStatus.SUBMITTED) {
        throw new ConflictException('This plan is no longer awaiting review');
      }
      if (
        dto.decision === BudgetPlanDecision.APPROVE &&
        plan.createdById === actor.id
      ) {
        throw new ForbiddenException(
          'Chairman cannot approve a plan they created',
        );
      }

      const decision = this.mapDecision(dto.decision);
      plan.status = decision.status;
      plan.reviewedById = actor.id;
      plan.reviewedAt = new Date();
      plan.reviewComment = dto.comment ?? null;
      await manager.save(plan);
      await this.writeHistory(manager, {
        planId: plan.id,
        actor,
        eventType: decision.eventType,
        fromStatus: BudgetPlanStatus.SUBMITTED,
        toStatus: decision.status,
        afterData: {
          decision: dto.decision,
          comment: dto.comment ?? null,
          reviewedAt: plan.reviewedAt.toISOString(),
        },
      });
    });

    return this.getById(actorId, planId);
  }

  private async getActor(actorId: string): Promise<User> {
    const actor = await this.userRepository.findOne({ where: { id: actorId } });
    if (!actor) {
      throw new UnauthorizedException('Authenticated user no longer exists');
    }
    return actor;
  }

  private resolveTargetClubId(actor: User, requestedClubId?: string): string {
    if (actor.roleName === RoleName.CLUB_OWNER) {
      if (!actor.clubId) {
        throw new ForbiddenException('Club Owner is not assigned to a club');
      }
      if (requestedClubId && requestedClubId !== actor.clubId) {
        throw new ForbiddenException(
          'Club Owner cannot create a budget plan for another club',
        );
      }
      return actor.clubId;
    }
    if (actor.roleName === RoleName.CHAIRMAN) {
      if (!requestedClubId) {
        throw new BadRequestException('clubId is required for Chairman');
      }
      return requestedClubId;
    }
    throw new ForbiddenException(
      'Only Club Owner or Chairman can create a budget plan',
    );
  }

  private assertCanView(actor: User, plan: BudgetPlan): void {
    if (
      actor.roleName === RoleName.CHAIRMAN ||
      actor.roleName === RoleName.FINANCIAL_CONTROLLER
    ) {
      return;
    }
    if (
      (actor.roleName === RoleName.CLUB_OWNER ||
        actor.roleName === RoleName.CONTRIBUTOR) &&
      actor.clubId === plan.clubId
    ) {
      return;
    }
    throw new ForbiddenException('You cannot view this budget plan');
  }

  private assertCanEdit(actor: User, plan: BudgetPlan): void {
    if (actor.roleName === RoleName.CHAIRMAN) return;
    if (
      (actor.roleName === RoleName.CLUB_OWNER ||
        actor.roleName === RoleName.CONTRIBUTOR) &&
      actor.clubId === plan.clubId
    ) {
      return;
    }
    throw new ForbiddenException('You cannot edit this budget plan');
  }

  private assertEditableStatus(status: BudgetPlanStatus): void {
    if (
      status !== BudgetPlanStatus.DRAFT &&
      status !== BudgetPlanStatus.CHANGES_REQUESTED
    ) {
      throw new ConflictException(
        'Only Draft or Changes Requested plans can be edited',
      );
    }
  }

  private assertFiscalYearAcceptsPlans(fiscalYear: {
    status: FiscalYearStatus;
    submissionOpenDate: Date;
    submissionDeadlineDate: Date;
  }): void {
    if (fiscalYear.status !== FiscalYearStatus.PUBLISHED) {
      throw new BadRequestException(
        'Fiscal year is not published for budget plan submission',
      );
    }
    if (!fiscalYear.submissionOpenDate || !fiscalYear.submissionDeadlineDate) {
      throw new BadRequestException(
        'Fiscal year submission window is not configured',
      );
    }
    const now = new Date();
    if (now < fiscalYear.submissionOpenDate) {
      throw new BadRequestException(
        'Fiscal year submission window has not opened yet',
      );
    }
    if (now > fiscalYear.submissionDeadlineDate) {
      throw new BadRequestException(
        'Fiscal year submission deadline has passed',
      );
    }
  }

  private resolvePlanPeriod(
    planType: BudgetPlanType,
    startDate: string | undefined,
    endDate: string | undefined,
    fiscalStart: Date,
    fiscalEnd: Date,
  ): { startDate: string; endDate: string } {
    const fiscalStartDate = this.toDateOnly(fiscalStart);
    const fiscalEndDate = this.toDateOnly(fiscalEnd);
    if (planType === BudgetPlanType.ANNUAL) {
      return { startDate: fiscalStartDate, endDate: fiscalEndDate };
    }
    if (!startDate || !endDate) {
      throw new BadRequestException(
        'Start date and end date are required for an ad-hoc plan',
      );
    }
    if (startDate < fiscalStartDate || endDate > fiscalEndDate) {
      throw new BadRequestException(
        'Ad-hoc plan dates must be within the fiscal year',
      );
    }
    return { startDate, endDate };
  }

  private assertGroupsFitPeriod(
    groups: BudgetPlanGroupInput[],
    planStart: string,
    planEnd: string,
  ): void {
    for (const group of groups) {
      if (group.type !== BudgetPlanGroupType.EVENT) continue;
      if (group.startDate && group.startDate < planStart) {
        throw new BadRequestException(
          `Event group "${group.name}" starts before the plan period`,
        );
      }
      if (group.endDate && group.endDate > planEnd) {
        throw new BadRequestException(
          `Event group "${group.name}" ends after the plan period`,
        );
      }
    }
  }

  private assertReadyForSubmission(plan: BudgetPlan): void {
    const groups = plan.groups ?? [];
    const items = groups.flatMap((group) => group.items ?? []);
    if (groups.length === 0) {
      throw new BadRequestException(
        'Add at least one budget plan group before submission',
      );
    }
    if (items.length === 0) {
      throw new BadRequestException(
        'Add at least one valid budget item before submission',
      );
    }
    if (items.some((item) => Number(item.lineTotal) <= 0)) {
      throw new BadRequestException('All budget item amounts must be positive');
    }
    this.assertGroupsFitPeriod(
      groups.map((group) => ({
        name: group.name,
        type: group.type,
        scheduleType: group.scheduleType ?? undefined,
        startDate: group.startDate ?? undefined,
        endDate: group.endDate ?? undefined,
        participants: group.participants ?? undefined,
        description: group.description ?? undefined,
        items: [],
      })),
      plan.startDate!,
      plan.endDate!,
    );
  }

  private calculatePlanTotal(groups: BudgetPlanGroupInput[]): number {
    return groups.reduce(
      (planTotal, group) =>
        planTotal +
        group.items.reduce(
          (groupTotal, item) =>
            groupTotal +
            Math.round(item.unitPrice * item.quantity * item.occurrences),
          0,
        ),
      0,
    );
  }

  private countItems(groups: BudgetPlanGroupInput[]): number {
    return groups.reduce((total, group) => total + group.items.length, 0);
  }

  private async replaceStructure(
    manager: EntityManager,
    planId: string,
    groups: BudgetPlanGroupInput[],
  ): Promise<void> {
    await manager.delete(BudgetPlanGroup, { budgetPlanId: planId });
    for (const [groupIndex, input] of groups.entries()) {
      const subtotal = input.items.reduce(
        (total, item) =>
          total + Math.round(item.unitPrice * item.quantity * item.occurrences),
        0,
      );
      const group = manager.create(BudgetPlanGroup, {
        budgetPlanId: planId,
        name: input.name,
        type: input.type,
        scheduleType: input.scheduleType ?? null,
        startDate: input.startDate ?? null,
        endDate: input.endDate ?? null,
        participants: input.participants ?? null,
        description: input.description ?? null,
        sortOrder: groupIndex,
        subtotal: String(subtotal),
      });
      const savedGroup = await manager.save(group);
      for (const [itemIndex, inputItem] of input.items.entries()) {
        const lineTotal = Math.round(
          inputItem.unitPrice * inputItem.quantity * inputItem.occurrences,
        );
        const activeMonths = inputItem.activeMonths ?? [];
        const item = manager.create(BudgetPlanItem, {
          groupId: savedGroup.id,
          name: inputItem.name,
          category: inputItem.category,
          unit: inputItem.unit,
          unitPrice: String(Math.round(inputItem.unitPrice)),
          quantity: String(inputItem.quantity),
          occurrences: inputItem.occurrences,
          participants: inputItem.participants ?? null,
          activeMonths,
          monthlyAllocations: this.allocateByMonth(lineTotal, activeMonths),
          notes: inputItem.notes ?? null,
          lineTotal: String(lineTotal),
          sortOrder: itemIndex,
        });
        await manager.save(item);
      }
    }
  }

  private allocateByMonth(
    total: number,
    activeMonths: number[],
  ): MonthlyAllocation[] {
    if (activeMonths.length === 0) return [];
    const base = Math.floor(total / activeMonths.length);
    let remainder = total - base * activeMonths.length;
    return activeMonths.map((month) => {
      const amount = base + (remainder > 0 ? 1 : 0);
      remainder = Math.max(0, remainder - 1);
      return { month, amount: String(amount) };
    });
  }

  private async writeHistory(
    manager: EntityManager,
    input: {
      planId: string;
      actor: User;
      eventType: BudgetPlanHistoryEvent;
      fromStatus: BudgetPlanStatus | null;
      toStatus: BudgetPlanStatus;
      afterData: Record<string, unknown>;
    },
  ): Promise<void> {
    await manager.save(
      manager.create(BudgetPlanHistory, {
        budgetPlanId: input.planId,
        actorId: input.actor.id,
        actorRole: input.actor.roleName,
        eventType: input.eventType,
        fromStatus: input.fromStatus,
        toStatus: input.toStatus,
        afterData: input.afterData,
      }),
    );
  }

  private mapDecision(decision: BudgetPlanDecision): {
    status: BudgetPlanStatus;
    eventType: BudgetPlanHistoryEvent;
  } {
    if (decision === BudgetPlanDecision.APPROVE) {
      return {
        status: BudgetPlanStatus.APPROVED,
        eventType: BudgetPlanHistoryEvent.PLAN_APPROVED,
      };
    }
    if (decision === BudgetPlanDecision.REQUEST_CHANGES) {
      return {
        status: BudgetPlanStatus.CHANGES_REQUESTED,
        eventType: BudgetPlanHistoryEvent.CHANGES_REQUESTED,
      };
    }
    return {
      status: BudgetPlanStatus.REJECTED,
      eventType: BudgetPlanHistoryEvent.PLAN_REJECTED,
    };
  }

  private mapToItemResponse(entity: BudgetPlan): BudgetPlanItemResponseDto {
    const response = new BudgetPlanItemResponseDto();
    response.id = entity.id;
    response.createdAt = entity.createdAt;
    response.updatedAt = entity.updatedAt;
    response.fiscalYearId = entity.fiscalYearId;
    response.clubId = entity.clubId;
    response.title = entity.title;
    response.description = entity.description;
    response.planType = entity.planType;
    response.startDate = entity.startDate;
    response.endDate = entity.endDate;
    response.currency = entity.currency;
    response.status = entity.status;
    response.totalPlannedAmount = entity.totalPlannedAmount;
    response.version = entity.version;
    response.createdById = entity.createdById;
    response.submittedById = entity.submittedById;
    response.submittedAt = entity.submittedAt;
    response.reviewedById = entity.reviewedById;
    response.reviewedAt = entity.reviewedAt;
    response.reviewComment = entity.reviewComment;
    response.clubName = entity.club?.name;
    response.fiscalYear = entity.fiscalYear?.year;
    response.groups = (entity.groups ?? [])
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((group) => ({
        id: group.id,
        name: group.name,
        type: group.type,
        scheduleType: group.scheduleType,
        startDate: group.startDate,
        endDate: group.endDate,
        participants: group.participants,
        description: group.description,
        sortOrder: group.sortOrder,
        subtotal: group.subtotal,
        items: (group.items ?? [])
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((item) => ({
            id: item.id,
            name: item.name,
            category: item.category,
            unit: item.unit,
            unitPrice: item.unitPrice,
            quantity: item.quantity,
            occurrences: item.occurrences,
            participants: item.participants,
            activeMonths: item.activeMonths,
            monthlyAllocations: item.monthlyAllocations,
            notes: item.notes,
            lineTotal: item.lineTotal,
            sortOrder: item.sortOrder,
          })),
      }));
    response.groupCount = response.groups.length;
    response.itemCount = response.groups.reduce(
      (total, group) => total + group.items.length,
      0,
    );
    return response;
  }

  private toDateOnly(value: Date): string {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private isUniqueViolation(error: unknown): boolean {
    return (
      error instanceof QueryFailedError &&
      (error.driverError as { code?: string } | undefined)?.code === '23505'
    );
  }
}
