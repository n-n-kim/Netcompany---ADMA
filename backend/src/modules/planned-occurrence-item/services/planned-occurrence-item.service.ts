import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, In, Repository } from 'typeorm';
import { PlannedOccurrenceItemRepository } from '../repositories/planned-occurrence-item.repository';
import { PlannedOccurrenceItem } from '../entities/planned-occurrence-item.entity';
import { EventItem } from '../../event-item/entities/event-item.entity';
import { Event } from '../../event/entities/event.entity';
import { RecurrenceRule } from '../../recurrence-rule/entities/recurrence-rule.entity';
import { BudgetPlanVersion } from '../../budget-plan-version/entities/budget-plan-version.entity';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { FiscalYear } from '../../fiscal-year/entities/fiscal-year.entity';
import { BudgetPlanVersionStatus } from '../../budget-plan-version/enums/budget-plan-version-status.enum';
import { PlannedOccurrenceItemListQuery } from '../dtos/queries/planned-occurrence-item-list-query.dto';
import { CreatePlannedOccurrenceItemBody } from '../dtos/requests/planned-occurrence-item-requests.dto';
import { PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { isChairmanOrFc, isClubOwner } from 'src/common/utils/role';
import { isFiscalYearEnded } from 'src/common/utils/fiscal-year';
import { generateRuleDates } from '../../event/recurrence/generate-sessions';

@Injectable()
export class PlannedOccurrenceItemService {
  constructor(
    private readonly occurrenceItemRepository: PlannedOccurrenceItemRepository,
    @InjectRepository(EventItem) private readonly eventItemRepository: Repository<EventItem>,
    @InjectRepository(Event) private readonly eventRepository: Repository<Event>,
    @InjectRepository(RecurrenceRule) private readonly ruleRepository: Repository<RecurrenceRule>,
    @InjectRepository(BudgetPlanVersion) private readonly versionRepository: Repository<BudgetPlanVersion>,
    @InjectRepository(BudgetPlan) private readonly planRepository: Repository<BudgetPlan>,
    @InjectRepository(FiscalYear) private readonly fiscalYearRepository: Repository<FiscalYear>,
  ) {}

  // ─── GET /planned-occurrence-items ────────────────────────────────────────

  async findAll(
    query: PlannedOccurrenceItemListQuery,
    currentUser: UserPayload,
  ): Promise<PaginationResult<PlannedOccurrenceItem>> {
    if (!query.eventId && !query.eventItemId && !query.ids) {
      throw new BadRequestException('eventId, eventItemId or ids is required');
    }

    const where: FindOptionsWhere<PlannedOccurrenceItem> = {};
    if (query.ids) where.id = In(query.ids);
    if (query.eventId) where.eventId = In(query.eventId);
    if (query.eventItemId) where.eventItemId = In(query.eventItemId);
    if (query.originalDate) where.originalDate = query.originalDate;
    if (query.isIncluded !== undefined) where.isIncluded = query.isIncluded;
    if (query.createdAt) where.createdAt = new Date(query.createdAt);
    if (query.updatedAt) where.updatedAt = new Date(query.updatedAt);

    // Giới hạn quyền áp sau cùng, nhưng TRƯỚC khi phân trang để total/page đúng.
    const candidateEventIds =
      query.eventId ??
      [
        ...new Set(
          (
            await this.occurrenceItemRepository.find({
              where: query.ids ? { id: In(query.ids) } : { eventItemId: In(query.eventItemId!) },
              select: { eventId: true },
            })
          ).map((o) => o.eventId),
        ),
      ];
    const readable = await this.readableEventIds(candidateEventIds, currentUser);
    if (!readable.size) {
      return { data: [], pagination: { total: 0, page: query.page, limit: query.limit, totalPages: 0 } };
    }
    where.eventId = In([...readable]);

    return this.occurrenceItemRepository.findWithPagination({
      where,
      order: { originalDate: 'ASC', createdAt: 'ASC' },
      page: query.page,
      limit: query.limit,
    });
  }

  // ─── GET /planned-occurrence-items/:id ────────────────────────────────────

  async findOne(id: string, currentUser: UserPayload): Promise<PlannedOccurrenceItem> {
    const row = await this.occurrenceItemRepository.findOneBy({ id });
    if (!row) throw new NotFoundException('Planned occurrence item not found');
    const readable = await this.readableEventIds([row.eventId], currentUser);
    if (!readable.has(row.eventId)) throw new NotFoundException('Planned occurrence item not found');
    return row;
  }

  // ─── POST /planned-occurrence-items ───────────────────────────────────────

  async create(body: CreatePlannedOccurrenceItemBody, currentUser: UserPayload): Promise<PlannedOccurrenceItem> {
    const item = await this.eventItemRepository.findOneBy({ id: body.eventItemId });
    if (!item) throw new NotFoundException('Event item not found');
    await this.ensureCanWriteEvent(item.eventId, currentUser);

    const rule = await this.ruleRepository.findOneBy({ eventId: item.eventId });
    if (!rule) throw new ConflictException('Event has no recurrence rule yet');
    if (!generateRuleDates(rule).includes(body.originalDate)) {
      throw new BadRequestException('originalDate is not a date generated by the recurrence rule');
    }
    if (
      await this.occurrenceItemRepository.exists({
        where: { eventItemId: item.id, originalDate: body.originalDate },
      })
    ) {
      throw new ConflictException('This item is already excluded from that session');
    }

    return this.occurrenceItemRepository.save(
      this.occurrenceItemRepository.create({
        eventId: item.eventId,
        eventItemId: item.id,
        originalDate: body.originalDate,
        isIncluded: false,
      }),
    );
  }

  // ─── DELETE /planned-occurrence-items/:id ─────────────────────────────────

  /** Xóa dòng = item được chọn lại ở buổi đó. */
  async remove(id: string, currentUser: UserPayload): Promise<void> {
    const row = await this.occurrenceItemRepository.findOneBy({ id });
    if (!row) throw new NotFoundException('Planned occurrence item not found');
    await this.ensureCanWriteEvent(row.eventId, currentUser);
    await this.occurrenceItemRepository.delete({ id });
  }

  // ─── Kiểm tra quyền (xem mục 2 của task 2) ───────────────────────────────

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
