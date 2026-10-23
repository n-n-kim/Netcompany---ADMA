import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, FindOptionsWhere, In, Repository } from 'typeorm';
import { EventRepository } from '../repositories/event.repository';
import { Event } from '../entities/event.entity';
import { EventItem } from '../../event-item/entities/event-item.entity';
import { EventIdentity } from '../../event-identity/entities/event-identity.entity';
import { BudgetPlanVersion } from '../../budget-plan-version/entities/budget-plan-version.entity';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { FiscalYear } from '../../fiscal-year/entities/fiscal-year.entity';
import { RecurrenceRule } from '../../recurrence-rule/entities/recurrence-rule.entity';
import { RecurrenceException } from '../../recurrence-exception/entities/recurrence-exception.entity';
import { BudgetPlanVersionStatus } from '../../budget-plan-version/enums/budget-plan-version-status.enum';
import { RecurrenceExceptionType } from '../../recurrence-exception/enums/recurrence-exception-type.enum';
import { EventListQuery } from '../dtos/queries/event-list-query.dto';
import { EventSessionsQuery } from '../dtos/queries/event-sessions-query.dto';
import { CreateEventBody } from '../dtos/requests/create-event.dto';
import { PatchEventBody } from '../dtos/requests/patch-event.dto';
import { PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { isChairmanOrFc, isClubOwner } from 'src/common/utils/role';
import { isFiscalYearEnded } from 'src/common/utils/fiscal-year';
import { buildSessionTimes, generateSessions, zonedToUtc } from '../recurrence/generate-sessions';

export type EventSessionView = {
  originalDate: string;
  startAt: Date;
  endAt: Date;
  status: 'SCHEDULED' | 'RESCHEDULED' | 'SKIPPED';
  exceptionId?: string;
};

@Injectable()
export class EventService {
  constructor(
    private readonly eventRepository: EventRepository,
    @InjectRepository(BudgetPlanVersion) private readonly versionRepository: Repository<BudgetPlanVersion>,
    @InjectRepository(BudgetPlan) private readonly planRepository: Repository<BudgetPlan>,
    @InjectRepository(FiscalYear) private readonly fiscalYearRepository: Repository<FiscalYear>,
    @InjectRepository(RecurrenceRule) private readonly ruleRepository: Repository<RecurrenceRule>,
    @InjectRepository(RecurrenceException) private readonly exceptionRepository: Repository<RecurrenceException>,
    private readonly dataSource: DataSource,
  ) {}

  // ─── GET /events ──────────────────────────────────────────────────────────

  async findAll(query: EventListQuery, currentUser: UserPayload): Promise<PaginationResult<Event>> {
    if (!query.budgetPlanVersionId && !query.ids) {
      throw new BadRequestException('budgetPlanVersionId or ids is required');
    }

    const where: FindOptionsWhere<Event> = {};
    if (query.ids) where.id = In(query.ids);
    if (query.budgetPlanVersionId) where.budgetPlanVersionId = In(query.budgetPlanVersionId);
    if (query.eventIdentityId) where.eventIdentityId = In(query.eventIdentityId);
    if (query.title !== undefined) where.title = query.title;
    if (query.description !== undefined) where.description = query.description;
    if (query.avatarUrl !== undefined) where.avatarUrl = query.avatarUrl;
    if (query.location !== undefined) where.location = query.location;
    if (query.expectedParticipants !== undefined) where.expectedParticipants = query.expectedParticipants;
    if (query.sortOrder !== undefined) where.sortOrder = query.sortOrder;
    if (query.createdAt) where.createdAt = new Date(query.createdAt);
    if (query.updatedAt) where.updatedAt = new Date(query.updatedAt);

    // Giới hạn quyền áp sau cùng, nhưng TRƯỚC khi phân trang để total/page đúng.
    const candidateVersionIds =
      query.budgetPlanVersionId ??
      [
        ...new Set(
          (await this.eventRepository.find({ where: { id: In(query.ids!) }, select: { budgetPlanVersionId: true } })).map(
            (e) => e.budgetPlanVersionId,
          ),
        ),
      ];
    const readableVersionIds = await this.readableVersionIds(candidateVersionIds, currentUser);
    if (!readableVersionIds.size) {
      return { data: [], pagination: { total: 0, page: query.page, limit: query.limit, totalPages: 0 } };
    }
    where.budgetPlanVersionId = In([...readableVersionIds]);

    return this.eventRepository.findWithPagination({
      where,
      order: { sortOrder: 'ASC', createdAt: 'ASC' },
      page: query.page,
      limit: query.limit,
    });
  }

  // ─── GET /events/:id ──────────────────────────────────────────────────────

  async findOne(id: string, currentUser: UserPayload): Promise<Event> {
    return this.ensureCanReadEvent(id, currentUser);
  }

  // ─── POST /events ─────────────────────────────────────────────────────────

  async create(body: CreateEventBody, currentUser: UserPayload): Promise<Event> {
    const version = await this.versionRepository.findOneBy({ id: body.budgetPlanVersionId });
    if (!version) throw new NotFoundException('Budget plan version not found');
    const plan = await this.ensureCanWriteVersion(version, currentUser);

    // Đây là chỗ duy nhất tạo event mới: identity + event trong cùng transaction.
    return this.dataSource.transaction(async (manager) => {
      const identity = await manager.getRepository(EventIdentity).save({ budgetPlanId: plan.id });
      const eventRepo = manager.getRepository(Event);
      return eventRepo.save(
        eventRepo.create({
          budgetPlanVersionId: version.id,
          eventIdentityId: identity.id,
          title: body.title,
          description: body.description ?? null,
          avatarUrl: body.avatarUrl ?? null,
          location: body.location,
          expectedParticipants: body.expectedParticipants,
          sortOrder: body.sortOrder ?? 0,
        }),
      );
    });
  }

  // ─── PATCH /events/:id ────────────────────────────────────────────────────

  async update(id: string, body: PatchEventBody, currentUser: UserPayload): Promise<Event> {
    const event = await this.ensureCanWriteEvent(id, currentUser);
    const participantsChanged =
      body.expectedParticipants !== undefined && body.expectedParticipants !== event.expectedParticipants;
    for (const [key, value] of Object.entries(body)) {
      if (value !== undefined) (event as any)[key] = value;
    }
    if (!participantsChanged) return this.eventRepository.save(event);

    // Item phụ thuộc số người tham gia luôn có quantity = expectedParticipants.
    return this.dataSource.transaction(async (manager) => {
      const saved = await manager.getRepository(Event).save(event);
      await manager
        .getRepository(EventItem)
        .update({ eventId: saved.id, dependsOnParticipant: true }, { quantity: saved.expectedParticipants });
      return saved;
    });
  }

  // ─── DELETE /events/:id ───────────────────────────────────────────────────

  async remove(id: string, currentUser: UserPayload): Promise<void> {
    const event = await this.ensureCanWriteEvent(id, currentUser);

    await this.dataSource.transaction(async (manager) => {
      // Bảng con xóa theo ON DELETE CASCADE ở DB.
      await manager.getRepository(Event).delete({ id: event.id });
      const stillUsed = await manager
        .getRepository(Event)
        .exists({ where: { eventIdentityId: event.eventIdentityId } });
      if (!stillUsed) {
        await manager.getRepository(EventIdentity).delete({ id: event.eventIdentityId });
      }
    });
  }

  // ─── GET /events/:id/sessions ─────────────────────────────────────────────

  async getSessions(
    id: string,
    query: EventSessionsQuery,
    currentUser: UserPayload,
  ): Promise<EventSessionView[]> {
    await this.ensureCanReadEvent(id, currentUser);

    const rule = await this.ruleRepository.findOneBy({ eventId: id });
    if (!rule) return [];
    const exceptions = await this.exceptionRepository.findBy({ eventId: id });

    const { sessions, skippedDates } = generateSessions(rule, exceptions);
    const views: EventSessionView[] = sessions.map((s) => ({ ...s }));
    for (const date of skippedDates) {
      const { startAt, endAt } = buildSessionTimes(rule, date);
      const exception = exceptions.find(
        (e) => e.originalDate === date && e.type === RecurrenceExceptionType.SKIP,
      );
      views.push({ originalDate: date, startAt, endAt, status: 'SKIPPED', exceptionId: exception?.id });
    }

    // from/to là ngày địa phương theo timezone của rule, lọc theo startAt.
    const from = query.from ? zonedToUtc(query.from, '00:00', rule.timezone) : null;
    const toExclusive = query.to ? zonedToUtc(nextDay(query.to), '00:00', rule.timezone) : null;
    return views
      .filter((s) => (!from || s.startAt >= from) && (!toExclusive || s.startAt < toExclusive))
      .sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  }

  // ─── Kiểm tra quyền (xem mục 2 của task) ─────────────────────────────────

  private canReadVersion(version: BudgetPlanVersion, plan: BudgetPlan, user: UserPayload): boolean {
    const isOwner = isClubOwner(user) && user.clubId === plan.clubId;
    const isReviewer = isChairmanOrFc(user) && version.status !== BudgetPlanVersionStatus.DRAFT;
    return isOwner || isReviewer;
  }

  private async readableVersionIds(versionIds: string[], user: UserPayload): Promise<Set<string>> {
    if (!versionIds.length) return new Set();
    const versions = await this.versionRepository.findBy({ id: In(versionIds) });
    const plans = await this.planRepository.findBy({
      id: In([...new Set(versions.map((v) => v.budgetPlanId))]),
    });
    const planById = new Map(plans.map((p) => [p.id, p]));
    return new Set(
      versions
        .filter((v) => {
          const plan = planById.get(v.budgetPlanId);
          return plan && this.canReadVersion(v, plan, user);
        })
        .map((v) => v.id),
    );
  }

  private async ensureCanReadEvent(eventId: string, user: UserPayload): Promise<Event> {
    const event = await this.eventRepository.findOneBy({ id: eventId });
    if (!event) throw new NotFoundException('Event not found');

    const version = await this.versionRepository.findOneBy({ id: event.budgetPlanVersionId });
    const plan = version && (await this.planRepository.findOneBy({ id: version.budgetPlanId }));
    if (!version || !plan || !this.canReadVersion(version, plan, user)) {
      throw new NotFoundException('Event not found');
    }
    return event;
  }

  /** Trả về plan của version nếu user được ghi; lỗi theo thứ tự 404 → 403 → 409 → 409. */
  private async ensureCanWriteVersion(version: BudgetPlanVersion, user: UserPayload): Promise<BudgetPlan> {
    const plan = await this.planRepository.findOneBy({ id: version.budgetPlanId });
    if (!plan || !this.canReadVersion(version, plan, user)) {
      throw new NotFoundException('Budget plan version not found');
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
    return plan;
  }

  private async ensureCanWriteEvent(eventId: string, user: UserPayload): Promise<Event> {
    const event = await this.eventRepository.findOneBy({ id: eventId });
    if (!event) throw new NotFoundException('Event not found');
    const version = await this.versionRepository.findOneBy({ id: event.budgetPlanVersionId });
    if (!version) throw new NotFoundException('Event not found');
    try {
      await this.ensureCanWriteVersion(version, user);
    } catch (error) {
      if (error instanceof NotFoundException) throw new NotFoundException('Event not found');
      throw error;
    }
    return event;
  }
}

function nextDay(date: string): string {
  return new Date(Date.parse(date) + 86_400_000).toISOString().slice(0, 10);
}
