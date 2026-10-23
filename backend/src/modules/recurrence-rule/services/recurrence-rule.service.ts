import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ArrayContains, FindOptionsWhere, In, Repository } from 'typeorm';
import { RecurrenceRuleRepository } from '../repositories/recurrence-rule.repository';
import { RecurrenceRule } from '../entities/recurrence-rule.entity';
import { Event } from '../../event/entities/event.entity';
import { BudgetPlanVersion } from '../../budget-plan-version/entities/budget-plan-version.entity';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { FiscalYear } from '../../fiscal-year/entities/fiscal-year.entity';
import { RecurrenceException } from '../../recurrence-exception/entities/recurrence-exception.entity';
import { BudgetPlanVersionStatus } from '../../budget-plan-version/enums/budget-plan-version-status.enum';
import { RecurrenceRuleListQuery } from '../dtos/queries/recurrence-rule-list-query.dto';
import {
  CreateRecurrenceRuleBody,
  PatchRecurrenceRuleBody,
} from '../dtos/requests/recurrence-rule-requests.dto';
import { PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { isChairmanOrFc, isClubOwner } from 'src/common/utils/role';
import { isFiscalYearEnded } from 'src/common/utils/fiscal-year';
import { deriveOccurrenceColumns, generateSessions } from '../../event/recurrence/generate-sessions';
import { findSessionsOutsideFiscalYear } from '../../event/recurrence/recurrence-validation';
import { checkScheduleShape } from '../../event/recurrence/recurrence-schedule.schema';

@Injectable()
export class RecurrenceRuleService {
  constructor(
    private readonly ruleRepository: RecurrenceRuleRepository,
    @InjectRepository(Event) private readonly eventRepository: Repository<Event>,
    @InjectRepository(BudgetPlanVersion) private readonly versionRepository: Repository<BudgetPlanVersion>,
    @InjectRepository(BudgetPlan) private readonly planRepository: Repository<BudgetPlan>,
    @InjectRepository(FiscalYear) private readonly fiscalYearRepository: Repository<FiscalYear>,
    @InjectRepository(RecurrenceException) private readonly exceptionRepository: Repository<RecurrenceException>,
  ) {}

  // ─── GET /recurrence-rules ────────────────────────────────────────────────

  async findAll(query: RecurrenceRuleListQuery, currentUser: UserPayload): Promise<PaginationResult<RecurrenceRule>> {
    if (!query.eventId && !query.ids) {
      throw new BadRequestException('eventId or ids is required');
    }

    const where: FindOptionsWhere<RecurrenceRule> = {};
    if (query.ids) where.id = In(query.ids);
    if (query.eventId) where.eventId = In(query.eventId);
    if (query.frequency) where.frequency = query.frequency;
    if (query.interval !== undefined) where.interval = query.interval;
    if (query.byWeekday) where.byWeekday = ArrayContains(query.byWeekday);
    if (query.byMonthDay) where.byMonthDay = ArrayContains(query.byMonthDay);
    if (query.activeFromMonth !== undefined) where.activeFromMonth = query.activeFromMonth;
    if (query.activeToMonth !== undefined) where.activeToMonth = query.activeToMonth;
    if (query.seriesStartDate) where.seriesStartDate = query.seriesStartDate;
    if (query.seriesEndDate) where.seriesEndDate = query.seriesEndDate;
    if (query.sessionStartTime !== undefined) where.sessionStartTime = query.sessionStartTime;
    if (query.sessionDurationMinutes !== undefined) where.sessionDurationMinutes = query.sessionDurationMinutes;
    if (query.timezone !== undefined) where.timezone = query.timezone;
    if (query.occurrenceCount !== undefined) where.occurrenceCount = query.occurrenceCount;
    if (query.firstOccurrenceAt) where.firstOccurrenceAt = new Date(query.firstOccurrenceAt);
    if (query.lastOccurrenceAt) where.lastOccurrenceAt = new Date(query.lastOccurrenceAt);
    if (query.createdAt) where.createdAt = new Date(query.createdAt);
    if (query.updatedAt) where.updatedAt = new Date(query.updatedAt);

    // Giới hạn quyền áp sau cùng, nhưng TRƯỚC khi phân trang để total/page đúng.
    const candidateEventIds =
      query.eventId ??
      [
        ...new Set(
          (await this.ruleRepository.find({ where: { id: In(query.ids!) }, select: { eventId: true } })).map(
            (r) => r.eventId,
          ),
        ),
      ];
    const readable = await this.readableEventIds(candidateEventIds, currentUser);
    if (!readable.size) {
      return { data: [], pagination: { total: 0, page: query.page, limit: query.limit, totalPages: 0 } };
    }
    where.eventId = In([...readable]);

    return this.ruleRepository.findWithPagination({
      where,
      order: { createdAt: 'ASC' },
      page: query.page,
      limit: query.limit,
    });
  }

  // ─── GET /recurrence-rules/:id ────────────────────────────────────────────

  async findOne(id: string, currentUser: UserPayload): Promise<RecurrenceRule> {
    const rule = await this.ruleRepository.findOneBy({ id });
    if (!rule) throw new NotFoundException('Recurrence rule not found');
    const readable = await this.readableEventIds([rule.eventId], currentUser);
    if (!readable.has(rule.eventId)) throw new NotFoundException('Recurrence rule not found');
    return rule;
  }

  // ─── POST /recurrence-rules ───────────────────────────────────────────────

  async create(body: CreateRecurrenceRuleBody, currentUser: UserPayload): Promise<RecurrenceRule> {
    const { fiscalYear } = await this.ensureCanWriteEvent(body.eventId, currentUser);

    if (await this.ruleRepository.exists({ where: { eventId: body.eventId } })) {
      throw new ConflictException('Event already has a recurrence rule');
    }

    const rule = this.ruleRepository.create({
      eventId: body.eventId,
      frequency: body.frequency,
      interval: body.interval,
      byWeekday: body.byWeekday ?? null,
      byMonthDay: body.byMonthDay ?? null,
      activeFromMonth: body.activeFromMonth ?? null,
      activeToMonth: body.activeToMonth ?? null,
      seriesStartDate: body.seriesStartDate,
      seriesEndDate: body.seriesEndDate,
      sessionStartTime: body.sessionStartTime,
      sessionDurationMinutes: body.sessionDurationMinutes,
      timezone: body.timezone,
    });
    // Event chưa có rule thì chưa có exception.
    Object.assign(rule, this.deriveAndValidate(rule, [], fiscalYear));
    return this.ruleRepository.save(rule);
  }

  // ─── PATCH /recurrence-rules/:id ──────────────────────────────────────────

  async update(id: string, body: PatchRecurrenceRuleBody, currentUser: UserPayload): Promise<RecurrenceRule> {
    const rule = await this.ruleRepository.findOneBy({ id });
    if (!rule) throw new NotFoundException('Recurrence rule not found');
    const { fiscalYear } = await this.ensureCanWriteEvent(rule.eventId, currentUser);

    for (const [key, value] of Object.entries(body)) {
      if (value !== undefined) (rule as any)[key] = value;
    }
    const shapeErrors = checkScheduleShape(rule);
    if (shapeErrors.length) throw new BadRequestException(shapeErrors[0]);

    const exceptions = await this.exceptionRepository.findBy({ eventId: rule.eventId });
    Object.assign(rule, this.deriveAndValidate(rule, exceptions, fiscalYear));
    return this.ruleRepository.save(rule);
  }

  /** Sinh buổi, kiểm tra nằm trong fiscal year, trả 3 cột dẫn xuất. */
  private deriveAndValidate(rule: RecurrenceRule, exceptions: RecurrenceException[], fiscalYear: FiscalYear) {
    const { sessions } = generateSessions(rule, exceptions);
    if (findSessionsOutsideFiscalYear(sessions, fiscalYear).length) {
      throw new BadRequestException('Some sessions fall outside the fiscal year');
    }
    return deriveOccurrenceColumns(sessions);
  }

  // ─── Kiểm tra quyền (xem mục 2 của task) ─────────────────────────────────

  private canReadVersion(version: BudgetPlanVersion, plan: BudgetPlan, user: UserPayload): boolean {
    const isOwner = isClubOwner(user) && user.clubId === plan.clubId;
    const isReviewer = isChairmanOrFc(user) && version.status !== BudgetPlanVersionStatus.DRAFT;
    return isOwner || isReviewer;
  }

  private async readableEventIds(eventIds: string[], user: UserPayload): Promise<Set<string>> {
    if (!eventIds.length) return new Set();
    const events = await this.eventRepository.findBy({ id: In(eventIds) });
    const versions = await this.versionRepository.findBy({
      id: In([...new Set(events.map((e) => e.budgetPlanVersionId))]),
    });
    const plans = await this.planRepository.findBy({
      id: In([...new Set(versions.map((v) => v.budgetPlanId))]),
    });
    const versionById = new Map(versions.map((v) => [v.id, v]));
    const planById = new Map(plans.map((p) => [p.id, p]));
    return new Set(
      events
        .filter((e) => {
          const version = versionById.get(e.budgetPlanVersionId);
          const plan = version && planById.get(version.budgetPlanId);
          return version && plan && this.canReadVersion(version, plan, user);
        })
        .map((e) => e.id),
    );
  }

  /** Lỗi theo thứ tự 404 → 403 → 409 (không phải DRAFT) → 409 (fiscal year đã kết thúc). */
  private async ensureCanWriteEvent(eventId: string, user: UserPayload): Promise<{ event: Event; fiscalYear: FiscalYear }> {
    const event = await this.eventRepository.findOneBy({ id: eventId });
    if (!event) throw new NotFoundException('Event not found');

    const version = await this.versionRepository.findOneBy({ id: event.budgetPlanVersionId });
    const plan = version && (await this.planRepository.findOneBy({ id: version.budgetPlanId }));
    if (!version || !plan || !this.canReadVersion(version, plan, user)) {
      throw new NotFoundException('Event not found');
    }
    if (!isClubOwner(user) || user.clubId !== plan.clubId) {
      throw new ForbiddenException('Only the club owner can edit this plan');
    }
    if (version.status !== BudgetPlanVersionStatus.DRAFT) {
      throw new ConflictException('This version has been submitted and can no longer be edited');
    }
    const fiscalYear = await this.fiscalYearRepository.findOneBy({ id: plan.fiscalYearId });
    if (!fiscalYear || isFiscalYearEnded(fiscalYear)) {
      throw new ConflictException('The fiscal year has ended');
    }
    return { event, fiscalYear };
  }
}
