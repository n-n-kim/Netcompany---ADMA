import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, FindOptionsWhere, In, Repository } from 'typeorm';
import { EventRepository } from '../repositories/event.repository';
import { Event } from '../entities/event.entity';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { FiscalYear } from '../../fiscal-year/entities/fiscal-year.entity';
import { Occurrence } from '../../occurrence/entities/occurrence.entity';
import { BudgetPlanStatus } from '../../budget-plan/enums/budget-plan-status.enum';
import { FiscalYearStatus } from '../../fiscal-year/enums/fiscal-year-status.enum';
import { ApprovalState } from 'src/common/enums/approval-state.enum';
import { EventFrequency } from '../enums/event-frequency.enum';
import { EventListQuery } from '../dtos/queries/event-list-query.dto';
import { CreateEventBody, OccurrenceInput } from '../dtos/requests/create-event.dto';
import { PatchEventBody } from '../dtos/requests/patch-event.dto';
import { PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { isChairmanOrFc, isClubOwner, isInClub } from 'src/common/utils/role';
import { operationRange } from 'src/common/utils/fiscal-year';
import { generateDates } from '../recurrence/generate-dates';
import {
  checkOccurrences,
  defaultOccurrences,
  mergeWithExisting,
  OccurrenceDraft,
} from '../recurrence/resolve-occurrences';
import { checkRecurrenceRule, normalizeRecurrenceRule, RecurrenceRule } from '../recurrence/recurrence-rule';

/** Schedule fields: changing any of them regenerates the occurrences. */
const SCHEDULE_FIELDS = ['frequency', 'recurrenceRule', 'startDate', 'endDate'] as const;

type ScheduleFields = Pick<
  Event,
  'frequency' | 'recurrenceRule' | 'startDate' | 'endDate' | 'startTime' | 'endTime'
>;

@Injectable()
export class EventService {
  constructor(
    private readonly eventRepository: EventRepository,
    @InjectRepository(BudgetPlan) private readonly planRepository: Repository<BudgetPlan>,
    @InjectRepository(FiscalYear) private readonly fiscalYearRepository: Repository<FiscalYear>,
    private readonly dataSource: DataSource,
  ) {}

  // ─── GET /events ──────────────────────────────────────────────────────────

  async findAll(query: EventListQuery, currentUser: UserPayload): Promise<PaginationResult<Event>> {
    if (!query.budgetPlanId && !query.ids) {
      throw new BadRequestException('budgetPlanId or ids is required');
    }

    const where: FindOptionsWhere<Event> = {};
    if (query.ids) where.id = In(query.ids);
    if (query.budgetPlanId) where.budgetPlanId = In(query.budgetPlanId);
    if (query.createdById) where.createdById = In(query.createdById);
    if (query.title !== undefined) where.title = query.title;
    if (query.description !== undefined) where.description = query.description;
    if (query.location !== undefined) where.location = query.location;
    if (query.expectedParticipants !== undefined) where.expectedParticipants = query.expectedParticipants;
    if (query.frequency !== undefined) where.frequency = query.frequency;
    if (query.startDate !== undefined) where.startDate = query.startDate;
    if (query.endDate !== undefined) where.endDate = query.endDate;
    if (query.startTime !== undefined) where.startTime = query.startTime;
    if (query.endTime !== undefined) where.endTime = query.endTime;
    if (query.timezone !== undefined) where.timezone = query.timezone;
    if (query.approvalState !== undefined) where.approvalState = query.approvalState;
    if (query.createdAt) where.createdAt = new Date(query.createdAt);
    if (query.updatedAt) where.updatedAt = new Date(query.updatedAt);

    // Access scope last, but before paging so total / pages are right.
    const candidatePlanIds =
      query.budgetPlanId ??
      [
        ...new Set(
          (await this.eventRepository.find({ where: { id: In(query.ids!) }, select: { budgetPlanId: true } })).map(
            (e) => e.budgetPlanId,
          ),
        ),
      ];
    const readablePlanIds = await this.readablePlanIds(candidatePlanIds, currentUser);
    if (!readablePlanIds.length) {
      return { data: [], pagination: { total: 0, page: query.page, limit: query.limit, totalPages: 0 } };
    }
    where.budgetPlanId = In(readablePlanIds);

    return this.eventRepository.findWithPagination({
      where,
      order: { startDate: 'ASC', createdAt: 'ASC' },
      page: query.page,
      limit: query.limit,
    });
  }

  // ─── GET /events/:id ──────────────────────────────────────────────────────

  async findOne(id: string, currentUser: UserPayload): Promise<Event> {
    const event = await this.eventRepository.findOneBy({ id });
    if (!event) throw new NotFoundException('Event not found');
    const plan = await this.planRepository.findOneBy({ id: event.budgetPlanId });
    if (!plan || !this.canReadPlan(plan, currentUser)) throw new NotFoundException('Event not found');
    return event;
  }

  // ─── POST /events ─────────────────────────────────────────────────────────

  async create(body: CreateEventBody, currentUser: UserPayload): Promise<Event> {
    const plan = await this.planRepository.findOneBy({ id: body.budgetPlanId });
    if (!plan || !this.canReadPlan(plan, currentUser)) throw new NotFoundException('Budget plan not found');
    const fiscalYear = await this.ensureCanWritePlan(plan, currentUser);

    const schedule: ScheduleFields = {
      frequency: body.frequency,
      recurrenceRule: body.recurrenceRule ?? null,
      startDate: body.startDate,
      endDate: body.endDate,
      startTime: body.startTime ?? null,
      endTime: body.endTime ?? null,
    };
    const ruleDates = this.validateSchedule(schedule, fiscalYear);
    const occurrences = body.occurrences
      ? this.checkedOccurrences(schedule, ruleDates, body.occurrences)
      : defaultOccurrences(schedule, ruleDates);

    return this.dataSource.transaction(async (manager) => {
      const eventRepo = manager.getRepository(Event);
      const event = await eventRepo.save(
        eventRepo.create({
          budgetPlanId: plan.id,
          title: body.title,
          description: body.description ?? null,
          location: body.location ?? null,
          expectedParticipants: body.expectedParticipants,
          timezone: body.timezone,
          ...schedule,
          recurrenceRule: this.normalizedRule(schedule),
          approvalState: ApprovalState.DRAFT,
          createdById: currentUser.userId,
        }),
      );
      await this.replaceOccurrences(manager, event.id, occurrences);
      return event;
    });
  }

  // ─── PATCH /events/:id ────────────────────────────────────────────────────

  async update(id: string, body: PatchEventBody, currentUser: UserPayload): Promise<Event> {
    const { event, fiscalYear } = await this.ensureCanWriteEvent(id, currentUser);

    const { occurrences: sentOccurrences, ...fields } = body;
    for (const [key, value] of Object.entries(fields)) {
      if (value !== undefined) (event as any)[key] = value;
    }
    // Switching to ONCE drops the rule unless the client sent one (it would then be rejected).
    if (body.frequency === EventFrequency.ONCE && body.recurrenceRule === undefined) event.recurrenceRule = null;

    const scheduleChanged = SCHEDULE_FIELDS.some((field) => body[field] !== undefined);
    const ruleDates = this.validateSchedule(event, fiscalYear);
    const checkedList = sentOccurrences ? this.checkedOccurrences(event, ruleDates, sentOccurrences) : null;
    event.recurrenceRule = this.normalizedRule(event);
    // A row of the approved baseline that is edited goes into the next ADDITION.
    if (event.approvalState === ApprovalState.APPROVED) event.approvalState = ApprovalState.MODIFIED;

    return this.dataSource.transaction(async (manager) => {
      const saved = await manager.getRepository(Event).save(event);
      if (checkedList) {
        await this.replaceOccurrences(manager, saved.id, checkedList);
      } else if (scheduleChanged) {
        const existing = await manager.getRepository(Occurrence).findBy({ eventId: saved.id });
        await this.replaceOccurrences(manager, saved.id, mergeWithExisting(saved, ruleDates, existing as OccurrenceDraft[]));
      }
      return saved;
    });
  }

  // ─── DELETE /events/:id ───────────────────────────────────────────────────

  async remove(id: string, currentUser: UserPayload): Promise<void> {
    const { event } = await this.ensureCanWriteEvent(id, currentUser);
    if (event.approvalState === ApprovalState.DRAFT) {
      // Never approved: delete for real; child rows go with ON DELETE CASCADE.
      await this.eventRepository.delete({ id: event.id });
    } else {
      // Part of the baseline: soft delete so the ADDITION diff shows it as removed.
      await this.eventRepository.softDelete({ id: event.id });
    }
  }

  // ─── Schedule ─────────────────────────────────────────────────────────────

  /** Checks the schedule fields together and returns the dates they produce. */
  private validateSchedule(schedule: ScheduleFields, fiscalYear: FiscalYear): string[] {
    const errors = checkRecurrenceRule(schedule.frequency, schedule.recurrenceRule);
    if (schedule.endDate < schedule.startDate) errors.push('endDate must be on or after startDate');
    if (schedule.frequency === EventFrequency.ONCE && schedule.endDate !== schedule.startDate) {
      errors.push('A ONCE event must start and end on the same date');
    }
    if (schedule.startTime && schedule.endTime && schedule.endTime <= schedule.startTime) {
      errors.push('endTime must be after startTime');
    }
    const range = operationRange(fiscalYear);
    if (schedule.startDate < range.from || schedule.endDate > range.to) {
      errors.push(`Event dates must be inside the operation year (${range.from} .. ${range.to})`);
    }
    if (errors.length) throw new UnprocessableEntityException({ message: 'Invalid schedule', errors });

    const dates = generateDates(schedule.frequency, schedule.recurrenceRule, schedule.startDate, schedule.endDate);
    if (!dates.length) {
      throw new UnprocessableEntityException({
        message: 'Invalid schedule',
        errors: ['The recurrence rule gives no date in this range'],
      });
    }
    return dates;
  }

  private normalizedRule(schedule: Pick<Event, 'frequency' | 'recurrenceRule'>): RecurrenceRule | null {
    return schedule.frequency === EventFrequency.ONCE || !schedule.recurrenceRule
      ? null
      : normalizeRecurrenceRule(schedule.frequency, schedule.recurrenceRule);
  }

  /** A list sent by the client (frontend state) must match the rule: 422 with the reasons otherwise. */
  private checkedOccurrences(
    schedule: ScheduleFields,
    ruleDates: string[],
    list: OccurrenceInput[],
  ): OccurrenceDraft[] {
    const drafts = list as OccurrenceDraft[];
    const errors = checkOccurrences(schedule, ruleDates, drafts);
    if (errors.length) throw new UnprocessableEntityException({ message: 'Invalid occurrences', errors });
    return drafts;
  }

  /**
   * Saves the list, matching rows by date: an unchanged date keeps its id (so its item
   * selections stay), new dates are inserted, dates no longer in the list are deleted
   * (their item selections go with ON DELETE CASCADE).
   */
  private async replaceOccurrences(manager: EntityManager, eventId: string, list: OccurrenceDraft[]): Promise<void> {
    const repo = manager.getRepository(Occurrence);
    const existing = await repo.findBy({ eventId });
    const wanted = new Map(list.map((o) => [o.occurrenceDate, o]));

    const stale = existing.filter((o) => !wanted.has(o.occurrenceDate));
    if (stale.length) await repo.delete({ id: In(stale.map((o) => o.id)) });

    const byDate = new Map(existing.map((o) => [o.occurrenceDate, o]));
    const rows = list.map((o) =>
      repo.create({
        id: byDate.get(o.occurrenceDate)?.id,
        eventId,
        occurrenceDate: o.occurrenceDate,
        source: o.source,
        status: o.status,
        startTime: o.startTime ?? null,
        endTime: o.endTime ?? null,
        note: o.note ?? null,
      }),
    );
    if (rows.length) await repo.save(rows);
  }

  // ─── Access ───────────────────────────────────────────────────────────────

  /** Club members see their plan; Chairman / FC only once it has been submitted. */
  private canReadPlan(plan: BudgetPlan, user: UserPayload): boolean {
    const isMember = isInClub(user) && user.clubId === plan.clubId;
    const isReviewer = isChairmanOrFc(user) && plan.status !== BudgetPlanStatus.DRAFT;
    return isMember || isReviewer;
  }

  private async readablePlanIds(planIds: string[], user: UserPayload): Promise<string[]> {
    if (!planIds.length) return [];
    const plans = await this.planRepository.findBy({ id: In(planIds) });
    return plans.filter((plan) => this.canReadPlan(plan, user)).map((plan) => plan.id);
  }

  /**
   * Only the club owner edits, and only while the plan is editable:
   * DRAFT / CHANGES_REQUESTED while the year is DRAFT or PLANNING, or APPROVED / OPERATING with no adjustment waiting.
   * Errors in order 403 -> 409.
   */
  private async ensureCanWritePlan(plan: BudgetPlan, user: UserPayload): Promise<FiscalYear> {
    if (!isClubOwner(user) || user.clubId !== plan.clubId) {
      throw new ForbiddenException('Only the club owner can edit this plan');
    }
    const fiscalYear = await this.fiscalYearRepository.findOneBy({ id: plan.fiscalYearId });
    if (!fiscalYear) throw new NotFoundException('Fiscal year not found');

    // Plans exist from 1/1 (created by the year-rollover job), so clubs draft while the chairman
    // is still configuring the year (DRAFT); submitting needs PLANNING (published).
    const planning = [FiscalYearStatus.DRAFT, FiscalYearStatus.PLANNING].includes(fiscalYear.status);
    const draftLike = [BudgetPlanStatus.DRAFT, BudgetPlanStatus.CHANGES_REQUESTED].includes(plan.status);
    const adjustable =
      [BudgetPlanStatus.APPROVED, BudgetPlanStatus.OPERATING].includes(plan.status) &&
      !plan.hasPendingAdjustment &&
      (planning || fiscalYear.status === FiscalYearStatus.OPERATING);
    if (!(draftLike && planning) && !adjustable) {
      throw new ConflictException('This plan cannot be edited now');
    }
    return fiscalYear;
  }

  private async ensureCanWriteEvent(
    eventId: string,
    user: UserPayload,
  ): Promise<{ event: Event; plan: BudgetPlan; fiscalYear: FiscalYear }> {
    const event = await this.eventRepository.findOneBy({ id: eventId });
    if (!event) throw new NotFoundException('Event not found');
    const plan = await this.planRepository.findOneBy({ id: event.budgetPlanId });
    if (!plan || !this.canReadPlan(plan, user)) throw new NotFoundException('Event not found');
    const fiscalYear = await this.ensureCanWritePlan(plan, user);
    return { event, plan, fiscalYear };
  }
}
