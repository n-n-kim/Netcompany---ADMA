import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource, EntityManager, FindOptionsWhere, In } from 'typeorm';
import { EventRepository } from '../repositories/event.repository';
import { Event } from '../entities/event.entity';
import { FiscalYear } from '../../fiscal-year/entities/fiscal-year.entity';
import { FiscalYearStatus } from '../../fiscal-year/enums/fiscal-year-status.enum';
import { AdhocRequest } from '../../adhoc-request/entities/adhoc-request.entity';
import { createAdhocRequest } from '../../adhoc-request/services/create-adhoc-request';
import { Occurrence } from '../../occurrence/entities/occurrence.entity';
import { ApprovalState } from 'src/common/enums/approval-state.enum';
import { EventFrequency } from '../enums/event-frequency.enum';
import { EventListQuery } from '../dto/queries/event-list-query.dto';
import { CreateEventBody, OccurrenceInput } from '../dto/requests/create-event.dto';
import { PatchEventBody } from '../dto/requests/patch-event.dto';
import { PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { PlanAccessService } from 'src/common/access/plan-access.service';
import { operationRange, todayVn } from 'src/common/utils/fiscal-year';
import { generateDates } from './recurrence/generate-dates';
import { checkOccurrences, defaultOccurrences, mergeWithExisting, OccurrenceDraft } from './recurrence/resolve-occurrences';
import { checkRecurrenceRule, normalizeRecurrenceRule, RecurrenceRule } from './recurrence/recurrence-rule';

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
    private readonly access: PlanAccessService,
    private readonly dataSource: DataSource,
  ) {}

  // ─── GET /events ──────────────────────────────────────────────────────────

  async findAll(query: EventListQuery, currentUser: UserPayload): Promise<PaginationResult<Event>> {
    if (!query.budgetPlanId && !query.adhocRequestId && !query.ids) {
      throw new BadRequestException('budgetPlanId, adhocRequestId or ids is required');
    }

    const where: FindOptionsWhere<Event> = {};
    if (query.ids) where.id = In(query.ids);
    if (query.budgetPlanId) where.budgetPlanId = In(query.budgetPlanId);
    if (query.adhocRequestId) where.adhocRequestId = In(query.adhocRequestId);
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
    const empty = { data: [], pagination: { total: 0, page: query.page, limit: query.limit, totalPages: 0 } };
    if (query.budgetPlanId) {
      const readablePlanIds = await this.access.readablePlanIds(query.budgetPlanId, currentUser);
      if (!readablePlanIds.length) return empty;
      where.budgetPlanId = In(readablePlanIds);
    } else if (query.adhocRequestId) {
      const readable = await this.access.readableAdhocIds(query.adhocRequestId, currentUser);
      if (!readable.length) return empty;
      where.adhocRequestId = In(readable);
    } else {
      const readable = await this.access.readableEventIds(query.ids!, currentUser);
      if (!readable.length) return empty;
      where.id = In(readable);
    }

    return this.eventRepository.findWithPagination({
      where,
      order: { startDate: 'ASC', createdAt: 'ASC' },
      page: query.page,
      limit: query.limit,
    });
  }

  // ─── GET /events/:id ──────────────────────────────────────────────────────

  async findOne(id: string, currentUser: UserPayload): Promise<Event> {
    return (await this.access.getReadableEvent(id, currentUser)).event;
  }

  // ─── POST /events ─────────────────────────────────────────────────────────

  async create(body: CreateEventBody, currentUser: UserPayload): Promise<Event> {
    // An event belongs to the annual plan, or to an ad-hoc request of the operation year (one event each).
    let ownerColumns: { budgetPlanId: string | null; adhocRequestId: string | null } = { budgetPlanId: null, adhocRequestId: null };
    let fiscalYear: FiscalYear;
    if (body.budgetPlanId) {
      const writable = await this.access.getWritablePlan(body.budgetPlanId, currentUser);
      ownerColumns = { budgetPlanId: writable.plan.id, adhocRequestId: null };
      fiscalYear = writable.fiscalYear;
    } else if (body.adhocRequestId) {
      const writable = await this.access.getWritableAdhoc(body.adhocRequestId, currentUser);
      if (await this.eventRepository.exists({ where: { adhocRequestId: writable.request.id } })) {
        throw new ConflictException('An ad-hoc request carries a single event');
      }
      ownerColumns = { budgetPlanId: null, adhocRequestId: writable.request.id };
      fiscalYear = writable.fiscalYear;
    } else {
      // new ad-hoc event: its request is created in the transaction below
      fiscalYear = await this.operatingYear();
    }
    const adhoc = !body.budgetPlanId;

    const schedule: ScheduleFields = {
      frequency: body.frequency,
      recurrenceRule: body.recurrenceRule ?? null,
      startDate: body.startDate,
      endDate: body.endDate,
      startTime: body.startTime ?? null,
      endTime: body.endTime ?? null,
    };
    const ruleDates = this.validateSchedule(schedule, fiscalYear, adhoc);
    const occurrences = body.occurrences
      ? this.checkedOccurrences(schedule, ruleDates, body.occurrences)
      : defaultOccurrences(schedule, ruleDates);

    return this.dataSource.transaction(async (manager) => {
      if (body.adhoc) {
        const { request } = await createAdhocRequest(manager, currentUser, body.title);
        ownerColumns = { budgetPlanId: null, adhocRequestId: request.id };
      }
      const eventRepo = manager.getRepository(Event);
      const event = await eventRepo.save(
        eventRepo.create({
          ...ownerColumns,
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
    const { event, fiscalYear } = await this.access.getWritableEvent(id, currentUser);

    const { occurrences: sentOccurrences, ...fields } = body;
    for (const [key, value] of Object.entries(fields)) {
      if (value !== undefined) (event as any)[key] = value;
    }
    // Switching to ONCE drops the rule unless the client sent one (it would then be rejected).
    if (body.frequency === EventFrequency.ONCE && body.recurrenceRule === undefined) event.recurrenceRule = null;

    const scheduleChanged = SCHEDULE_FIELDS.some((field) => body[field] !== undefined);
    const ruleDates = this.validateSchedule(event, fiscalYear, Boolean(event.adhocRequestId));
    const checkedList = sentOccurrences ? this.checkedOccurrences(event, ruleDates, sentOccurrences) : null;
    event.recurrenceRule = this.normalizedRule(event);
    // A row of the approved baseline that is edited goes into the next ADDITION.
    PlanAccessService.markModified(event);

    return this.dataSource.transaction(async (manager) => {
      const saved = await manager.getRepository(Event).save(event);
      // an ad-hoc request is named after its only event
      if (saved.adhocRequestId && body.title !== undefined) {
        await manager.getRepository(AdhocRequest).update({ id: saved.adhocRequestId }, { title: saved.title });
      }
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
    const { event } = await this.access.getWritableEvent(id, currentUser);
    if (event.adhocRequestId) {
      // The event is the request: deleting it drops a request never sent; a sent one keeps its event.
      const request = await this.dataSource.getRepository(AdhocRequest).findOneByOrFail({ id: event.adhocRequestId });
      if (request.latestSubmissionId) throw new ConflictException('This ad-hoc event was already sent to the Chairman and cannot be deleted');
      await this.dataSource.getRepository(AdhocRequest).delete({ id: request.id }); // its event goes with it
      return;
    }
    if (event.approvalState === ApprovalState.DRAFT) {
      // Never approved: delete for real; child rows go with ON DELETE CASCADE.
      await this.eventRepository.delete({ id: event.id });
    } else {
      // Part of the baseline: soft delete so the ADDITION diff shows it as removed.
      await this.eventRepository.softDelete({ id: event.id });
    }
  }

  /** The fiscal year running now: where new ad-hoc events go. */
  private async operatingYear(): Promise<FiscalYear> {
    const year = await this.dataSource.getRepository(FiscalYear).findOneBy({ status: FiscalYearStatus.OPERATING });
    if (!year) throw new ConflictException('No fiscal year is running now');
    return year;
  }

  // ─── Schedule ─────────────────────────────────────────────────────────────

  /** Checks the schedule fields together and returns the dates they produce. */
  /** adhoc: an event added during the operation year cannot start in the past. */
  private validateSchedule(schedule: ScheduleFields, fiscalYear: FiscalYear, adhoc = false): string[] {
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
    if (adhoc && schedule.startDate < todayVn()) errors.push('An ad-hoc event cannot start in the past');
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
}
