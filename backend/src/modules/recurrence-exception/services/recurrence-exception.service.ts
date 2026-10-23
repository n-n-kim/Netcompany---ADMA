import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, FindOptionsWhere, In, Not, Repository } from 'typeorm';
import { RecurrenceExceptionRepository } from '../repositories/recurrence-exception.repository';
import { RecurrenceException } from '../entities/recurrence-exception.entity';
import { RecurrenceRule } from '../../recurrence-rule/entities/recurrence-rule.entity';
import { Event } from '../../event/entities/event.entity';
import { BudgetPlanVersion } from '../../budget-plan-version/entities/budget-plan-version.entity';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { FiscalYear } from '../../fiscal-year/entities/fiscal-year.entity';
import { BudgetPlanVersionStatus } from '../../budget-plan-version/enums/budget-plan-version-status.enum';
import { RecurrenceExceptionListQuery } from '../dtos/queries/recurrence-exception-list-query.dto';
import {
  checkExceptionShape,
  CreateRecurrenceExceptionBody,
  PatchRecurrenceExceptionBody,
} from '../dtos/requests/recurrence-exception-requests.dto';
import { PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { isChairmanOrFc, isClubOwner } from 'src/common/utils/role';
import { isFiscalYearEnded } from 'src/common/utils/fiscal-year';
import {
  deriveOccurrenceColumns,
  generateRuleDates,
  generateSessions,
} from '../../event/recurrence/generate-sessions';
import { findSessionsOutsideFiscalYear } from '../../event/recurrence/recurrence-validation';

const CANDIDATE_ID = 'candidate';

@Injectable()
export class RecurrenceExceptionService {
  constructor(
    private readonly exceptionRepository: RecurrenceExceptionRepository,
    @InjectRepository(RecurrenceRule) private readonly ruleRepository: Repository<RecurrenceRule>,
    @InjectRepository(Event) private readonly eventRepository: Repository<Event>,
    @InjectRepository(BudgetPlanVersion) private readonly versionRepository: Repository<BudgetPlanVersion>,
    @InjectRepository(BudgetPlan) private readonly planRepository: Repository<BudgetPlan>,
    @InjectRepository(FiscalYear) private readonly fiscalYearRepository: Repository<FiscalYear>,
    private readonly dataSource: DataSource,
  ) {}

  // ─── GET /recurrence-exceptions ───────────────────────────────────────────

  async findAll(query: RecurrenceExceptionListQuery, currentUser: UserPayload): Promise<PaginationResult<RecurrenceException>> {
    if (!query.eventId && !query.ids) {
      throw new BadRequestException('eventId or ids is required');
    }

    const where: FindOptionsWhere<RecurrenceException> = {};
    if (query.ids) where.id = In(query.ids);
    if (query.eventId) where.eventId = In(query.eventId);
    if (query.originalDate) where.originalDate = query.originalDate;
    if (query.type) where.type = query.type;
    if (query.overrideDate) where.overrideDate = query.overrideDate;
    if (query.overrideSessionStartTime !== undefined) where.overrideSessionStartTime = query.overrideSessionStartTime;
    if (query.overrideDurationMinutes !== undefined) where.overrideDurationMinutes = query.overrideDurationMinutes;
    if (query.createdAt) where.createdAt = new Date(query.createdAt);
    if (query.updatedAt) where.updatedAt = new Date(query.updatedAt);

    // Giới hạn quyền áp sau cùng, nhưng TRƯỚC khi phân trang để total/page đúng.
    const candidateEventIds =
      query.eventId ??
      [
        ...new Set(
          (await this.exceptionRepository.find({ where: { id: In(query.ids!) }, select: { eventId: true } })).map(
            (e) => e.eventId,
          ),
        ),
      ];
    const readable = await this.readableEventIds(candidateEventIds, currentUser);
    if (!readable.size) {
      return { data: [], pagination: { total: 0, page: query.page, limit: query.limit, totalPages: 0 } };
    }
    where.eventId = In([...readable]);

    return this.exceptionRepository.findWithPagination({
      where,
      order: { originalDate: 'ASC' },
      page: query.page,
      limit: query.limit,
    });
  }

  // ─── GET /recurrence-exceptions/:id ───────────────────────────────────────

  async findOne(id: string, currentUser: UserPayload): Promise<RecurrenceException> {
    const exception = await this.exceptionRepository.findOneBy({ id });
    if (!exception) throw new NotFoundException('Recurrence exception not found');
    const readable = await this.readableEventIds([exception.eventId], currentUser);
    if (!readable.has(exception.eventId)) throw new NotFoundException('Recurrence exception not found');
    return exception;
  }

  // ─── POST /recurrence-exceptions ──────────────────────────────────────────

  async create(body: CreateRecurrenceExceptionBody, currentUser: UserPayload): Promise<RecurrenceException> {
    const fiscalYear = await this.ensureCanWriteEvent(body.eventId, currentUser);

    const rule = await this.ruleRepository.findOneBy({ eventId: body.eventId });
    if (!rule) throw new ConflictException('Event has no recurrence rule yet');

    if (!generateRuleDates(rule).includes(body.originalDate)) {
      throw new BadRequestException('originalDate is not a date generated by the recurrence rule');
    }
    if (await this.exceptionRepository.exists({ where: { eventId: body.eventId, originalDate: body.originalDate } })) {
      throw new ConflictException('An exception already exists for this date');
    }

    const exception = this.exceptionRepository.create({
      eventId: body.eventId,
      originalDate: body.originalDate,
      type: body.type,
      overrideDate: body.overrideDate ?? null,
      overrideSessionStartTime: body.overrideSessionStartTime ?? null,
      overrideDurationMinutes: body.overrideDurationMinutes ?? null,
    });

    const existing = await this.exceptionRepository.findBy({ eventId: body.eventId });
    this.ensureRescheduledSessionInFiscalYear(rule, [...existing, { ...exception, id: CANDIDATE_ID }], fiscalYear);

    return this.dataSource.transaction(async (manager) => {
      const saved = await manager.getRepository(RecurrenceException).save(exception);
      await this.refreshRuleDerived(manager, rule);
      return saved;
    });
  }

  // ─── PATCH /recurrence-exceptions/:id ─────────────────────────────────────

  async update(
    id: string,
    body: PatchRecurrenceExceptionBody,
    currentUser: UserPayload,
  ): Promise<RecurrenceException> {
    const exception = await this.exceptionRepository.findOneBy({ id });
    if (!exception) throw new NotFoundException('Recurrence exception not found');
    const fiscalYear = await this.ensureCanWriteEvent(exception.eventId, currentUser);

    for (const [key, value] of Object.entries(body)) {
      if (value !== undefined) (exception as any)[key] = value;
    }
    const shapeError = checkExceptionShape(exception);
    if (shapeError) throw new BadRequestException(shapeError);

    const rule = await this.ruleRepository.findOneBy({ eventId: exception.eventId });
    if (!rule) throw new ConflictException('Event has no recurrence rule yet');

    const others = await this.exceptionRepository.findBy({ eventId: exception.eventId, id: Not(id) });
    this.ensureRescheduledSessionInFiscalYear(rule, [...others, exception], fiscalYear);

    return this.dataSource.transaction(async (manager) => {
      const saved = await manager.getRepository(RecurrenceException).save(exception);
      await this.refreshRuleDerived(manager, rule);
      return saved;
    });
  }

  // ─── DELETE /recurrence-exceptions/:id ────────────────────────────────────

  async remove(id: string, currentUser: UserPayload): Promise<void> {
    const exception = await this.exceptionRepository.findOneBy({ id });
    if (!exception) throw new NotFoundException('Recurrence exception not found');
    await this.ensureCanWriteEvent(exception.eventId, currentUser);

    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(RecurrenceException).delete({ id });
      const rule = await manager.getRepository(RecurrenceRule).findOneBy({ eventId: exception.eventId });
      if (rule) await this.refreshRuleDerived(manager, rule);
    });
  }

  // ─── Nội bộ ───────────────────────────────────────────────────────────────

  /** Buổi sau khi dời (hoặc đã dời) phải nằm trong fiscal year. */
  private ensureRescheduledSessionInFiscalYear(
    rule: RecurrenceRule,
    exceptions: RecurrenceException[],
    fiscalYear: FiscalYear,
  ): void {
    const { sessions } = generateSessions(rule, exceptions);
    const rescheduled = sessions.filter((s) => s.status === 'RESCHEDULED');
    if (findSessionsOutsideFiscalYear(rescheduled, fiscalYear).length) {
      throw new BadRequestException('Rescheduled session falls outside the fiscal year');
    }
  }

  /** Tính lại 3 cột dẫn xuất của rule từ exception hiện có trong transaction. */
  private async refreshRuleDerived(manager: EntityManager, rule: RecurrenceRule): Promise<void> {
    const exceptions = await manager.getRepository(RecurrenceException).findBy({ eventId: rule.eventId });
    const { sessions } = generateSessions(rule, exceptions);
    await manager.getRepository(RecurrenceRule).update({ id: rule.id }, deriveOccurrenceColumns(sessions));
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

  /** Trả về fiscal year; lỗi theo thứ tự 404 → 403 → 409 (không phải DRAFT) → 409 (fiscal year đã kết thúc). */
  private async ensureCanWriteEvent(eventId: string, user: UserPayload): Promise<FiscalYear> {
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
    return fiscalYear;
  }
}
