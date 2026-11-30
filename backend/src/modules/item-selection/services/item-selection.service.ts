import { Injectable, UnprocessableEntityException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, In } from 'typeorm';
import { PlanAccessService } from 'src/common/access/plan-access.service';
import { PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { buildWhere } from 'src/common/zod/list.zod';
import { Item } from '../../item/entities/item.entity';
import { Occurrence } from '../../occurrence/entities/occurrence.entity';
import { OccurrenceStatus } from '../../occurrence/enums/occurrence.enum';
import { ItemSelectionListQuery } from '../dto/queries/item-selection-list-query.dto';
import { PatchSelectionBody } from '../dto/requests/patch-selection-body.dto';
import { ReplaceSelectionsBody } from '../dto/requests/replace-selections-body.dto';
import { ItemSelection } from '../entities/item-selection.entity';
import { ItemSelectionRepository } from '../repositories/item-selection.repository';

@Injectable()
export class ItemSelectionService {
  constructor(
    private readonly selectionRepository: ItemSelectionRepository,
    @InjectRepository(Item) private readonly itemRepository: Repository<Item>,
    @InjectRepository(Occurrence) private readonly occurrenceRepository: Repository<Occurrence>,
    private readonly access: PlanAccessService,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(query: ItemSelectionListQuery, user: UserPayload): Promise<PaginationResult<ItemSelection>> {
    this.access.requireParentFilter(Boolean(query.itemId || query.ids), 'itemId or ids');
    const where = buildWhere<ItemSelection>(query, { idLists: ['itemId', 'occurrenceId'], equals: ['quantityOverride'] });
    const itemIds =
      query.itemId ?? [...new Set((await this.selectionRepository.findBy({ id: In(query.ids!) })).map((s) => s.itemId))];
    const items = itemIds.length ? await this.itemRepository.findBy({ id: In(itemIds) }) : [];
    const readableEvents = new Set(await this.access.readableEventIds([...new Set(items.map((i) => i.eventId))], user));
    where.itemId = In(items.filter((i) => readableEvents.has(i.eventId)).map((i) => i.id));
    return this.selectionRepository.findWithPagination({ where, order: { createdAt: 'ASC' }, page: query.page, limit: query.limit });
  }

  /** Replace every date of an item (checkboxes on the UI). Dates that stay keep their row. */
  async replace(body: ReplaceSelectionsBody, user: UserPayload): Promise<ItemSelection[]> {
    const item = await this.writableItem(body.itemId, user);
    const planned = await this.occurrenceRepository.findBy({ eventId: item.eventId, status: OccurrenceStatus.PLANNED });
    const allowed = new Set(planned.map((o) => o.id));
    const ids = body.selections.map((s) => s.occurrenceId);
    if (ids.some((id) => !allowed.has(id)) || new Set(ids).size !== ids.length) {
      throw new UnprocessableEntityException('selections must be distinct planned dates of the item event');
    }

    await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(ItemSelection);
      const existing = await repo.findBy({ itemId: item.id });
      const byOccurrence = new Map(existing.map((s) => [s.occurrenceId, s]));
      const wanted = new Set(ids);
      const stale = existing.filter((s) => !wanted.has(s.occurrenceId));
      if (stale.length) await repo.delete({ id: In(stale.map((s) => s.id)) });
      await repo.save(
        body.selections.map((s) =>
          repo.create({
            id: byOccurrence.get(s.occurrenceId)?.id,
            itemId: item.id,
            occurrenceId: s.occurrenceId,
            quantityOverride: s.quantityOverride ?? null,
          }),
        ),
      );
      await this.touchItem(manager, item);
    });
    return this.selectionRepository.findBy({ itemId: item.id });
  }

  async update(id: string, body: PatchSelectionBody, user: UserPayload): Promise<ItemSelection> {
    const selection = await this.selectionRepository.findOneBy({ id });
    if (!selection) throw new NotFoundException('Item selection not found');
    const item = await this.writableItem(selection.itemId, user);
    selection.quantityOverride = body.quantityOverride;
    return this.dataSource.transaction(async (manager) => {
      await this.touchItem(manager, item);
      return manager.getRepository(ItemSelection).save(selection);
    });
  }

  /** Uncheck one session of an item (the item stays for its other sessions). */
  async remove(id: string, user: UserPayload): Promise<void> {
    const selection = await this.selectionRepository.findOneBy({ id });
    if (!selection) throw new NotFoundException('Item selection not found');
    const item = await this.writableItem(selection.itemId, user);
    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(ItemSelection).delete({ id });
      await this.touchItem(manager, item);
    });
  }

  private async writableItem(itemId: string, user: UserPayload): Promise<Item> {
    const item = await this.itemRepository.findOneBy({ id: itemId });
    if (!item) throw new NotFoundException('Item not found');
    await this.access.getWritableEvent(item.eventId, user);
    return item;
  }

  /** The dates are part of the item: changing them on an approved item makes it MODIFIED. */
  private async touchItem(manager: DataSource['manager'], item: Item): Promise<void> {
    const before = item.approvalState;
    PlanAccessService.markModified(item);
    if (item.approvalState !== before) {
      await manager.getRepository(Item).update({ id: item.id }, { approvalState: item.approvalState });
    }
  }
}
