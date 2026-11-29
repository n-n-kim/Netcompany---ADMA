import { Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, In, IsNull, EntityManager } from 'typeorm';
import { PlanAccessService } from 'src/common/access/plan-access.service';
import { itemBudgets } from 'src/common/budget/budget';
import { ApprovalState } from 'src/common/enums/approval-state.enum';
import { PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { buildWhere } from 'src/common/zod/list.zod';
import { DetachItemBody } from '../dto/requests/detach-item-body.dto';
import { EventVendor } from '../../event-vendor/entities/event-vendor.entity';
import { ItemCategory } from '../../item-category/entities/item-category.entity';
import { ItemSelection } from '../../item-selection/entities/item-selection.entity';
import { Occurrence } from '../../occurrence/entities/occurrence.entity';
import { OccurrenceStatus } from '../../occurrence/enums/occurrence.enum';
import { ItemListQuery } from '../dto/queries/item-list-query.dto';
import { CreateItemBody } from '../dto/requests/create-item-body.dto';
import { PatchItemBody } from '../dto/requests/patch-item-body.dto';
import { EventBudgetSummary } from '../dto/responses/event-budget-summary.response';
import { Item } from '../entities/item.entity';
import { ItemRepository } from '../repositories/item.repository';

@Injectable()
export class ItemService {
  constructor(
    private readonly itemRepository: ItemRepository,
    @InjectRepository(ItemCategory) private readonly categoryRepository: Repository<ItemCategory>,
    @InjectRepository(EventVendor) private readonly eventVendorRepository: Repository<EventVendor>,
    @InjectRepository(Occurrence) private readonly occurrenceRepository: Repository<Occurrence>,
    @InjectRepository(ItemSelection) private readonly selectionRepository: Repository<ItemSelection>,
    private readonly access: PlanAccessService,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(query: ItemListQuery, user: UserPayload): Promise<PaginationResult<Item>> {
    this.access.requireParentFilter(Boolean(query.eventId || query.ids), 'eventId or ids');
    const where = buildWhere<Item>(query, {
      idLists: ['eventId', 'categoryId', 'vendorId'],
      equals: ['code', 'name', 'description', 'unit', 'unitPrice', 'quantityMode', 'quantity', 'approvalState'],
    });
    const eventIds =
      query.eventId ?? [...new Set((await this.itemRepository.findBy({ id: In(query.ids!) })).map((i) => i.eventId))];
    where.eventId = In(await this.access.readableEventIds(eventIds, user));
    return this.itemRepository.findWithPagination({ where, order: { createdAt: 'ASC' }, page: query.page, limit: query.limit });
  }

  async findOne(id: string, user: UserPayload): Promise<Item> {
    const item = await this.itemRepository.findOneBy({ id });
    if (!item) throw new NotFoundException('Item not found');
    await this.access.getReadableEvent(item.eventId, user).catch(() => {
      throw new NotFoundException('Item not found');
    });
    return item;
  }

  async create(body: CreateItemBody, user: UserPayload): Promise<Item> {
    const { event, plan } = await this.access.getWritableEvent(body.eventId, user);
    await this.checkRefs(plan, event.id, body.categoryId, body.vendorId);
    const occurrenceIds = await this.checkOccurrences(event.id, body.occurrenceIds, true);

    return this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(Item);
      const item = await repo.save(
        repo.create({
          eventId: event.id,
          categoryId: body.categoryId,
          vendorId: body.vendorId ?? null,
          code: body.code ?? null,
          name: body.name,
          description: body.description ?? null,
          unit: body.unit ?? null,
          unitPrice: body.unitPrice,
          quantityMode: body.quantityMode,
          quantity: body.quantity,
          approvalState: ApprovalState.DRAFT,
        }),
      );
      await this.replaceSelections(manager, item.id, occurrenceIds);
      return item;
    });
  }

  async update(id: string, body: PatchItemBody, user: UserPayload): Promise<Item> {
    const item = await this.itemRepository.findOneBy({ id });
    if (!item) throw new NotFoundException('Item not found');
    const { plan } = await this.access.getWritableEvent(item.eventId, user);
    const { occurrenceIds, ...fields } = body;
    await this.checkRefs(plan, item.eventId, fields.categoryId ?? item.categoryId, fields.vendorId === undefined ? item.vendorId : fields.vendorId);
    const selection = occurrenceIds ? await this.checkOccurrences(item.eventId, occurrenceIds, false) : null;

    for (const [key, value] of Object.entries(fields)) {
      if (value !== undefined) (item as any)[key] = value;
    }
    PlanAccessService.markModified(item);
    return this.dataSource.transaction(async (manager) => {
      const saved = await manager.getRepository(Item).save(item);
      if (selection) await this.replaceSelections(manager, item.id, selection);
      return saved;
    });
  }

  /**
   * Edit an item for one session only: the item leaves that session (selection removed, the item
   * itself is untouched for its other sessions) and a copy with the changes is created for it.
   */
  async detach(id: string, body: DetachItemBody, user: UserPayload): Promise<Item> {
    const item = await this.itemRepository.findOneBy({ id });
    if (!item) throw new NotFoundException('Item not found');
    const { event, plan } = await this.access.getWritableEvent(item.eventId, user);
    const { occurrenceId, ...changes } = body;
    const selection = await this.selectionRepository.findOneBy({ itemId: item.id, occurrenceId });
    if (!selection) throw new UnprocessableEntityException('The item is not used in this session');
    const categoryId = changes.categoryId ?? item.categoryId;
    const vendorId = changes.vendorId === undefined ? item.vendorId : changes.vendorId;
    await this.checkRefs(plan, event.id, categoryId, vendorId);

    return this.dataSource.transaction(async (manager) => {
      await manager.getRepository(ItemSelection).delete({ id: selection.id });
      if (item.approvalState === ApprovalState.APPROVED) {
        await manager.getRepository(Item).update({ id: item.id }, { approvalState: ApprovalState.MODIFIED });
      }
      const repo = manager.getRepository(Item);
      const copy = await repo.save(
        repo.create({
          eventId: item.eventId,
          categoryId,
          vendorId: vendorId ?? null,
          code: changes.code === undefined ? item.code : changes.code,
          name: changes.name ?? item.name,
          description: changes.description === undefined ? item.description : changes.description,
          unit: changes.unit === undefined ? item.unit : changes.unit,
          unitPrice: changes.unitPrice ?? item.unitPrice,
          quantityMode: changes.quantityMode ?? item.quantityMode,
          // the quantity of that session (its override) unless a new one is given
          quantity: changes.quantity ?? selection.quantityOverride ?? item.quantity,
          approvalState: ApprovalState.DRAFT,
        }),
      );
      await manager.getRepository(ItemSelection).insert({ itemId: copy.id, occurrenceId, quantityOverride: null });
      return copy;
    });
  }

  async remove(id: string, user: UserPayload): Promise<void> {
    const item = await this.itemRepository.findOneBy({ id });
    if (!item) throw new NotFoundException('Item not found');
    await this.access.getWritableEvent(item.eventId, user);
    if (item.approvalState === ApprovalState.DRAFT) await this.itemRepository.delete({ id });
    else await this.itemRepository.softDelete({ id }); // keep it for the ADDITION diff
  }

  async eventBudgetSummary(eventId: string, user: UserPayload): Promise<EventBudgetSummary> {
    const { event } = await this.access.getReadableEvent(eventId, user);
    const items = await this.itemRepository.findBy({ eventId });
    const occurrences = await this.occurrenceRepository.findBy({ eventId });
    const selections = items.length ? await this.selectionRepository.findBy({ itemId: In(items.map((i) => i.id)) }) : [];
    const lines = itemBudgets([event], occurrences, items, selections);

    const byCategory: Record<string, number> = {};
    const byOccurrence: Record<string, number> = {};
    const itemsByOccurrence: Record<string, number> = {};
    for (const line of lines) {
      byCategory[line.categoryId] = (byCategory[line.categoryId] ?? 0) + line.lineTotal;
      for (const [occurrenceId, amount] of Object.entries(line.perOccurrence)) {
        byOccurrence[occurrenceId] = (byOccurrence[occurrenceId] ?? 0) + amount;
        itemsByOccurrence[occurrenceId] = (itemsByOccurrence[occurrenceId] ?? 0) + 1;
      }
    }
    return {
      eventId,
      total: lines.reduce((sum, l) => sum + l.lineTotal, 0),
      byCategory,
      byOccurrence,
      itemsByOccurrence,
      items: lines.map(({ itemId, categoryId, sessionCount, lineTotal }) => ({ itemId, categoryId, sessionCount, lineTotal })),
    };
  }

  // ─── helpers ──────────────────────────────────────────────────────────────

  /** The category must be one of the item's event; the vendor one chosen for the event (Event Info, section 5). */
  private async checkRefs(_owner: { clubId: string }, eventId: string, categoryId: string, vendorId?: string | null): Promise<void> {
    const category = await this.categoryRepository.findOneBy({ id: categoryId, eventId, deletedAt: IsNull() });
    if (!category) throw new UnprocessableEntityException('Category not found in this event');
    if (vendorId && !(await this.eventVendorRepository.exists({ where: { eventId, vendorId } }))) {
      throw new UnprocessableEntityException('Add this vendor to the event first (Event Info, Vendors & Suppliers)');
    }
  }

  /** Occurrences must belong to the event and be planned. Empty on create = every planned date. */
  private async checkOccurrences(eventId: string, ids: string[] | undefined, defaultAll: boolean): Promise<string[]> {
    const planned = await this.occurrenceRepository.findBy({ eventId, status: OccurrenceStatus.PLANNED });
    if ((!ids || !ids.length) && defaultAll) return planned.map((o) => o.id);
    const allowed = new Set(planned.map((o) => o.id));
    const wrong = (ids ?? []).filter((id) => !allowed.has(id));
    if (wrong.length) throw new UnprocessableEntityException('occurrenceIds must be planned dates of this event');
    return [...new Set(ids)];
  }

  /** Keeps the quantity overrides of dates that stay selected. */
  private async replaceSelections(manager: EntityManager, itemId: string, occurrenceIds: string[]): Promise<void> {
    const repo = manager.getRepository(ItemSelection);
    const existing = await repo.findBy({ itemId });
    const wanted = new Set(occurrenceIds);
    const stale = existing.filter((s) => !wanted.has(s.occurrenceId));
    if (stale.length) await repo.delete({ id: In(stale.map((s) => s.id)) });
    const have = new Set(existing.map((s) => s.occurrenceId));
    const added = occurrenceIds.filter((id) => !have.has(id));
    if (added.length) await repo.insert(added.map((occurrenceId) => ({ itemId, occurrenceId, quantityOverride: null })));
  }
}
