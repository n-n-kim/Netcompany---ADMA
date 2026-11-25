import {
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Put,
  Query,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { createZodDto } from 'nestjs-zod';
import { DataSource, In, Repository } from 'typeorm';
import { z } from 'zod';
import { BaseRepository, PaginationResult } from 'src/common/repository/base.repository';
import { repositoryProvider } from 'src/common/repository/repository.provider';
import { PlanAccessService } from 'src/common/access/plan-access.service';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { UserPayload } from 'src/common/types/user-payload';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { buildWhere } from 'src/common/zod/list.zod';
import { ItemSelection } from './entities/item-selection.entity';
import { Item } from '../item/entities/item.entity';
import { Occurrence } from '../occurrence/entities/occurrence.entity';
import { OccurrenceStatus } from '../occurrence/enums/occurrence.enum';

// ─── DTOs ───────────────────────────────────────────────────────────────────

export const itemSelectionListQuerySchema = z.object({
  ...paginationQueryShape,
  limit: z.coerce.number().int().min(1).max(2000).default(2000),
  ids: uuidList.optional(),
  itemId: uuidList.optional(),
  occurrenceId: uuidList.optional(),
  quantityOverride: z.coerce.number().optional(),
  createdAt: z.iso.datetime({ offset: true }).optional(),
});
export type ItemSelectionListQuery = z.infer<typeof itemSelectionListQuerySchema>;
export class ItemSelectionListQueryDto extends createZodDto(itemSelectionListQuerySchema) {}

export const replaceSelectionsSchema = z.object({
  itemId: z.uuid(),
  selections: z
    .array(z.object({ occurrenceId: z.uuid(), quantityOverride: z.number().positive().nullish() }))
    .max(500),
});
export type ReplaceSelectionsBody = z.infer<typeof replaceSelectionsSchema>;
export class ReplaceSelectionsBodyDto extends createZodDto(replaceSelectionsSchema) {}

export const patchSelectionSchema = z.object({ quantityOverride: z.number().positive().nullable() });
export type PatchSelectionBody = z.infer<typeof patchSelectionSchema>;
export class PatchSelectionBodyDto extends createZodDto(patchSelectionSchema) {}

// ─── Service ────────────────────────────────────────────────────────────────

export class ItemSelectionRepository extends BaseRepository<ItemSelection> {}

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

// ─── Controller / module ────────────────────────────────────────────────────

@Controller('item-selections')
export class ItemSelectionController {
  constructor(private readonly selectionService: ItemSelectionService) {}

  @Get()
  async findAll(@Query() query: ItemSelectionListQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const result = await this.selectionService.findAll(query, user);
    return {
      message: 'Get item selection list successfully',
      data: { itemSelections: result.data, pagination: result.pagination },
    };
  }

  @Put()
  async replace(@Body() body: ReplaceSelectionsBodyDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return {
      message: 'Replace item selections successfully',
      data: { itemSelections: await this.selectionService.replace(body, user) },
    };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PatchSelectionBodyDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    return {
      message: 'Update item selection successfully',
      data: { itemSelection: await this.selectionService.update(id, body, user) },
    };
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([ItemSelection, Item, Occurrence])],
  controllers: [ItemSelectionController],
  providers: [repositoryProvider(ItemSelectionRepository, ItemSelection), ItemSelectionService],
})
export class ItemSelectionModule {}
