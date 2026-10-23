import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, In, Repository } from 'typeorm';
import { AgendaItemRepository } from '../repositories/agenda-item.repository';
import { AgendaItem } from '../entities/agenda-item.entity';
import { Event } from '../../event/entities/event.entity';
import { RecurrenceRule } from '../../recurrence-rule/entities/recurrence-rule.entity';
import { BudgetPlanVersion } from '../../budget-plan-version/entities/budget-plan-version.entity';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { FiscalYear } from '../../fiscal-year/entities/fiscal-year.entity';
import { BudgetPlanVersionStatus } from '../../budget-plan-version/enums/budget-plan-version-status.enum';
import { AgendaItemListQuery } from '../dtos/queries/agenda-item-list-query.dto';
import { CreateAgendaItemBody, PatchAgendaItemBody } from '../dtos/requests/agenda-item-requests.dto';
import { PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { isChairmanOrFc, isClubOwner } from 'src/common/utils/role';
import { isFiscalYearEnded } from 'src/common/utils/fiscal-year';
import { agendaFitsSession } from '../../event/recurrence/recurrence-validation';

@Injectable()
export class AgendaItemService {
  constructor(
    private readonly agendaItemRepository: AgendaItemRepository,
    @InjectRepository(Event) private readonly eventRepository: Repository<Event>,
    @InjectRepository(RecurrenceRule) private readonly ruleRepository: Repository<RecurrenceRule>,
    @InjectRepository(BudgetPlanVersion) private readonly versionRepository: Repository<BudgetPlanVersion>,
    @InjectRepository(BudgetPlan) private readonly planRepository: Repository<BudgetPlan>,
    @InjectRepository(FiscalYear) private readonly fiscalYearRepository: Repository<FiscalYear>,
  ) {}

  // ─── GET /agenda-items ────────────────────────────────────────────────────

  async findAll(query: AgendaItemListQuery, currentUser: UserPayload): Promise<PaginationResult<AgendaItem>> {
    if (!query.eventId && !query.ids) {
      throw new BadRequestException('eventId or ids is required');
    }

    const where: FindOptionsWhere<AgendaItem> = {};
    if (query.ids) where.id = In(query.ids);
    if (query.eventId) where.eventId = In(query.eventId);
    if (query.sortOrder !== undefined) where.sortOrder = query.sortOrder;
    if (query.startTime !== undefined) where.startTime = query.startTime;
    if (query.endTime !== undefined) where.endTime = query.endTime;
    if (query.activity !== undefined) where.activity = query.activity;
    if (query.createdAt) where.createdAt = new Date(query.createdAt);
    if (query.updatedAt) where.updatedAt = new Date(query.updatedAt);

    // Giới hạn quyền áp sau cùng, nhưng TRƯỚC khi phân trang để total/page đúng.
    const candidateEventIds =
      query.eventId ??
      [
        ...new Set(
          (await this.agendaItemRepository.find({ where: { id: In(query.ids!) }, select: { eventId: true } })).map(
            (i) => i.eventId,
          ),
        ),
      ];
    const readable = await this.readableEventIds(candidateEventIds, currentUser);
    if (!readable.size) {
      return { data: [], pagination: { total: 0, page: query.page, limit: query.limit, totalPages: 0 } };
    }
    where.eventId = In([...readable]);

    return this.agendaItemRepository.findWithPagination({
      where,
      order: { sortOrder: 'ASC', createdAt: 'ASC' },
      page: query.page,
      limit: query.limit,
    });
  }

  // ─── GET /agenda-items/:id ────────────────────────────────────────────────

  async findOne(id: string, currentUser: UserPayload): Promise<AgendaItem> {
    const item = await this.agendaItemRepository.findOneBy({ id });
    if (!item) throw new NotFoundException('Agenda item not found');
    const readable = await this.readableEventIds([item.eventId], currentUser);
    if (!readable.has(item.eventId)) throw new NotFoundException('Agenda item not found');
    return item;
  }

  // ─── POST /agenda-items ───────────────────────────────────────────────────

  async create(body: CreateAgendaItemBody, currentUser: UserPayload): Promise<AgendaItem> {
    await this.ensureCanWriteEvent(body.eventId, currentUser);
    await this.ensureWithinSession(body.eventId, body.startTime, body.endTime);

    return this.agendaItemRepository.save(
      this.agendaItemRepository.create({
        eventId: body.eventId,
        startTime: body.startTime,
        endTime: body.endTime,
        activity: body.activity,
        sortOrder: body.sortOrder ?? 0,
      }),
    );
  }

  // ─── PATCH /agenda-items/:id ──────────────────────────────────────────────

  async update(id: string, body: PatchAgendaItemBody, currentUser: UserPayload): Promise<AgendaItem> {
    const item = await this.agendaItemRepository.findOneBy({ id });
    if (!item) throw new NotFoundException('Agenda item not found');
    await this.ensureCanWriteEvent(item.eventId, currentUser);

    for (const [key, value] of Object.entries(body)) {
      if (value !== undefined) (item as any)[key] = value;
    }
    await this.ensureWithinSession(item.eventId, item.startTime, item.endTime);
    return this.agendaItemRepository.save(item);
  }

  // ─── DELETE /agenda-items/:id ─────────────────────────────────────────────

  async remove(id: string, currentUser: UserPayload): Promise<void> {
    const item = await this.agendaItemRepository.findOneBy({ id });
    if (!item) throw new NotFoundException('Agenda item not found');
    await this.ensureCanWriteEvent(item.eventId, currentUser);
    await this.agendaItemRepository.delete({ id });
  }

  /** Event đã có rule thì agenda phải nằm trong khung buổi; chưa có rule thì kiểm tra lúc nộp. */
  private async ensureWithinSession(eventId: string, startTime: string, endTime: string): Promise<void> {
    const rule = await this.ruleRepository.findOneBy({ eventId });
    if (rule && !agendaFitsSession({ startTime, endTime }, rule)) {
      throw new BadRequestException('Agenda item falls outside the session time window');
    }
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
  private async ensureCanWriteEvent(eventId: string, user: UserPayload): Promise<Event> {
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
    return event;
  }
}
