import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, In, Repository } from 'typeorm';
import { EventItemRepository } from '../repositories/event-item.repository';
import { EventItem } from '../entities/event-item.entity';
import { Event } from '../../event/entities/event.entity';
import { Vendor } from '../../vendor/entities/vendor.entity';
import { ItemBreakdown } from '../../item-breakdown/entities/item-breakdown.entity';
import { ItemBreakdownType } from '../../item-breakdown/enums/item-breakdown-type.enum';
import { BudgetPlanVersion } from '../../budget-plan-version/entities/budget-plan-version.entity';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { FiscalYear } from '../../fiscal-year/entities/fiscal-year.entity';
import { BudgetPlanVersionStatus } from '../../budget-plan-version/enums/budget-plan-version-status.enum';
import { EventItemListQuery } from '../dtos/queries/event-item-list-query.dto';
import { CreateEventItemBody, PatchEventItemBody } from '../dtos/requests/event-item-requests.dto';
import { PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { isChairmanOrFc, isClubOwner } from 'src/common/utils/role';
import { isFiscalYearEnded } from 'src/common/utils/fiscal-year';

@Injectable()
export class EventItemService {
  constructor(
    private readonly eventItemRepository: EventItemRepository,
    @InjectRepository(Event) private readonly eventRepository: Repository<Event>,
    @InjectRepository(Vendor) private readonly vendorRepository: Repository<Vendor>,
    @InjectRepository(ItemBreakdown) private readonly breakdownRepository: Repository<ItemBreakdown>,
    @InjectRepository(BudgetPlanVersion) private readonly versionRepository: Repository<BudgetPlanVersion>,
    @InjectRepository(BudgetPlan) private readonly planRepository: Repository<BudgetPlan>,
    @InjectRepository(FiscalYear) private readonly fiscalYearRepository: Repository<FiscalYear>,
  ) {}

  // ─── GET /event-items ─────────────────────────────────────────────────────

  async findAll(query: EventItemListQuery, currentUser: UserPayload): Promise<PaginationResult<EventItem>> {
    if (!query.eventId && !query.ids) {
      throw new BadRequestException('eventId or ids is required');
    }

    const where: FindOptionsWhere<EventItem> = {};
    if (query.ids) where.id = In(query.ids);
    if (query.eventId) where.eventId = In(query.eventId);
    if (query.lineageId) where.lineageId = In(query.lineageId);
    if (query.breakdownId) where.breakdownId = In(query.breakdownId);
    if (query.vendorId) where.vendorId = In(query.vendorId);
    if (query.title !== undefined) where.title = query.title;
    if (query.description !== undefined) where.description = query.description;
    if (query.dependsOnParticipant !== undefined) where.dependsOnParticipant = query.dependsOnParticipant;
    if (query.quantity !== undefined) where.quantity = query.quantity;
    if (query.unitPrice !== undefined) where.unitPrice = query.unitPrice;
    if (query.sortOrder !== undefined) where.sortOrder = query.sortOrder;
    if (query.createdAt) where.createdAt = new Date(query.createdAt);
    if (query.updatedAt) where.updatedAt = new Date(query.updatedAt);

    // Giới hạn quyền áp sau cùng, nhưng TRƯỚC khi phân trang để total/page đúng.
    const candidateEventIds =
      query.eventId ??
      [
        ...new Set(
          (await this.eventItemRepository.find({ where: { id: In(query.ids!) }, select: { eventId: true } })).map(
            (i) => i.eventId,
          ),
        ),
      ];
    const readable = await this.readableEventIds(candidateEventIds, currentUser);
    if (!readable.size) {
      return { data: [], pagination: { total: 0, page: query.page, limit: query.limit, totalPages: 0 } };
    }
    where.eventId = In([...readable]);

    return this.eventItemRepository.findWithPagination({
      where,
      order: { sortOrder: 'ASC', createdAt: 'ASC' },
      page: query.page,
      limit: query.limit,
    });
  }

  // ─── GET /event-items/:id ─────────────────────────────────────────────────

  async findOne(id: string, currentUser: UserPayload): Promise<EventItem> {
    const item = await this.eventItemRepository.findOneBy({ id });
    if (!item) throw new NotFoundException('Event item not found');
    const readable = await this.readableEventIds([item.eventId], currentUser);
    if (!readable.has(item.eventId)) throw new NotFoundException('Event item not found');
    return item;
  }

  // ─── POST /event-items ────────────────────────────────────────────────────

  async create(body: CreateEventItemBody, currentUser: UserPayload): Promise<EventItem> {
    const event = await this.ensureCanWriteEvent(body.eventId, currentUser);
    await this.ensureEventBreakdown(body.breakdownId);
    if (body.vendorId) await this.ensureVendorOfPlan(body.vendorId, event.budgetPlanVersionId);

    return this.eventItemRepository.save(
      this.eventItemRepository.create({
        eventId: event.id,
        breakdownId: body.breakdownId,
        vendorId: body.vendorId ?? null,
        title: body.title,
        description: body.description ?? null,
        dependsOnParticipant: body.dependsOnParticipant,
        // Phụ thuộc số người tham gia thì số lượng luôn là expectedParticipants.
        quantity: body.dependsOnParticipant ? event.expectedParticipants : body.quantity!,
        unitPrice: body.unitPrice,
        sortOrder: body.sortOrder ?? 0,
      }),
    );
  }

  // ─── PATCH /event-items/:id ───────────────────────────────────────────────

  async update(id: string, body: PatchEventItemBody, currentUser: UserPayload): Promise<EventItem> {
    const item = await this.eventItemRepository.findOneBy({ id });
    if (!item) throw new NotFoundException('Event item not found');
    const event = await this.ensureCanWriteEvent(item.eventId, currentUser);

    if (body.breakdownId !== undefined && body.breakdownId !== item.breakdownId) {
      await this.ensureEventBreakdown(body.breakdownId);
    }
    if (body.vendorId) await this.ensureVendorOfPlan(body.vendorId, event.budgetPlanVersionId);

    for (const [key, value] of Object.entries(body)) {
      if (value !== undefined) (item as any)[key] = value;
    }
    if (item.dependsOnParticipant) item.quantity = event.expectedParticipants;

    return this.eventItemRepository.save(item);
  }

  // ─── DELETE /event-items/:id ──────────────────────────────────────────────

  async remove(id: string, currentUser: UserPayload): Promise<void> {
    const item = await this.eventItemRepository.findOneBy({ id });
    if (!item) throw new NotFoundException('Event item not found');
    await this.ensureCanWriteEvent(item.eventId, currentUser);
    // planned_occurrence_item của item xóa theo ON DELETE CASCADE ở DB.
    await this.eventItemRepository.delete({ id });
  }

  // ─── Ràng buộc dữ liệu ────────────────────────────────────────────────────

  private async ensureEventBreakdown(breakdownId: string): Promise<void> {
    const breakdown = await this.breakdownRepository.findOneBy({ id: breakdownId });
    if (!breakdown || breakdown.type !== ItemBreakdownType.EVENT || !breakdown.isActive) {
      throw new BadRequestException('breakdownId must be an active breakdown of type EVENT');
    }
  }

  private async ensureVendorOfPlan(vendorId: string, versionId: string): Promise<void> {
    const vendor = await this.vendorRepository.findOneBy({ id: vendorId });
    if (!vendor || vendor.budgetPlanVersionId !== versionId) {
      throw new BadRequestException('vendorId must be a vendor of the same plan version');
    }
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
