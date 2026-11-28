import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, In } from 'typeorm';
import { PlanAccessService } from 'src/common/access/plan-access.service';
import { ApprovalState } from 'src/common/enums/approval-state.enum';
import { PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { buildWhere, isUniqueViolation } from 'src/common/zod/list.zod';
import { Item } from '../../item/entities/item.entity';
import { ItemCategoryListQuery } from '../dto/queries/item-category-list-query.dto';
import { CreateItemCategoryBody } from '../dto/requests/create-item-category-body.dto';
import { PatchItemCategoryBody } from '../dto/requests/patch-item-category-body.dto';
import { ItemCategory } from '../entities/item-category.entity';
import { ItemCategoryRepository } from '../repositories/item-category.repository';

/** Categories ("breakdowns") of an event. Access goes through the event, like items. */
@Injectable()
export class ItemCategoryService {
  constructor(
    private readonly categoryRepository: ItemCategoryRepository,
    @InjectRepository(Item) private readonly itemRepository: Repository<Item>,
    private readonly access: PlanAccessService,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(query: ItemCategoryListQuery, user: UserPayload): Promise<PaginationResult<ItemCategory>> {
    this.access.requireParentFilter(Boolean(query.eventId || query.ids), 'eventId or ids');
    const where = buildWhere<ItemCategory>(query, { idLists: ['eventId'], equals: ['name', 'sortOrder'] });
    const eventIds =
      query.eventId ?? [...new Set((await this.categoryRepository.findBy({ id: In(query.ids!) })).map((c) => c.eventId))];
    where.eventId = In(await this.access.readableEventIds(eventIds, user));
    return this.categoryRepository.findWithPagination({
      where,
      order: { sortOrder: 'ASC', createdAt: 'ASC' },
      page: query.page,
      limit: query.limit,
    });
  }

  async findOne(id: string, user: UserPayload): Promise<ItemCategory> {
    const category = await this.categoryRepository.findOneBy({ id });
    if (!category) throw new NotFoundException('Category not found');
    await this.access.getReadableEvent(category.eventId, user).catch(() => {
      throw new NotFoundException('Category not found');
    });
    return category;
  }

  async create(body: CreateItemCategoryBody, user: UserPayload): Promise<ItemCategory> {
    await this.access.getWritableEvent(body.eventId, user);
    const sortOrder = body.sortOrder ?? (await this.categoryRepository.count({ where: { eventId: body.eventId } }));
    return this.save(this.categoryRepository.create({ eventId: body.eventId, name: body.name, sortOrder }));
  }

  async update(id: string, body: PatchItemCategoryBody, user: UserPayload): Promise<ItemCategory> {
    const category = await this.findOne(id, user);
    await this.access.getWritableEvent(category.eventId, user);
    if (body.name !== undefined) category.name = body.name;
    if (body.sortOrder !== undefined) category.sortOrder = body.sortOrder;
    return this.save(category);
  }

  /**
   * Deletes the category with its items. Draft items go for good; items of the approved baseline are
   * soft-deleted (the next ADDITION shows them as removed), and then the category is kept soft-deleted too.
   */
  async remove(id: string, user: UserPayload): Promise<void> {
    const category = await this.findOne(id, user);
    await this.access.getWritableEvent(category.eventId, user);
    await this.dataSource.transaction(async (manager) => {
      const items = manager.getRepository(Item);
      const rows = await items.findBy({ categoryId: id });
      const drafts = rows.filter((i) => i.approvalState === ApprovalState.DRAFT).map((i) => i.id);
      const baseline = rows.filter((i) => i.approvalState !== ApprovalState.DRAFT).map((i) => i.id);
      if (drafts.length) await items.delete({ id: In(drafts) });
      if (baseline.length) await items.softDelete({ id: In(baseline) });
      const keepsHistory = await items.exists({ where: { categoryId: id }, withDeleted: true });
      if (keepsHistory) await manager.getRepository(ItemCategory).softDelete({ id });
      else await manager.getRepository(ItemCategory).delete({ id });
    });
  }

  private async save(category: ItemCategory): Promise<ItemCategory> {
    try {
      return await this.categoryRepository.save(category);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('A category with this name already exists in this event');
      throw error;
    }
  }
}
