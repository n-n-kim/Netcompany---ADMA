import { Body, ConflictException, Controller, Get, Injectable, Module, Put, Query, UnprocessableEntityException } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { DataSource, In, IsNull, Repository } from 'typeorm';
import { PlanAccessService } from 'src/common/access/plan-access.service';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { UserPayload } from 'src/common/types/user-payload';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { buildWhere, timestampFilterShape } from 'src/common/zod/list.zod';
import { Item } from '../item/entities/item.entity';
import { Vendor } from '../vendor/entities/vendor.entity';
import { canSeeVendor } from '../vendor/vendor.service';
import { EventVendor } from './entities/event-vendor.entity';

// ─── DTO ────────────────────────────────────────────────────────────────────

const eventVendorListQuerySchema = z.object({
  ids: uuidList.optional(),
  eventId: uuidList.optional(),
  vendorId: uuidList.optional(),
  ...timestampFilterShape,
});
type EventVendorListQuery = z.infer<typeof eventVendorListQuerySchema>;
class EventVendorListQueryDto extends createZodDto(eventVendorListQuerySchema) {}

const setEventVendorsSchema = z.object({
  eventId: z.uuid(),
  /** The full list: vendors not in it are removed from the event. */
  vendorIds: z.array(z.uuid()).max(200),
});
type SetEventVendorsBody = z.infer<typeof setEventVendorsSchema>;
class SetEventVendorsBodyDto extends createZodDto(setEventVendorsSchema) {}

// ─── Service ────────────────────────────────────────────────────────────────

@Injectable()
export class EventVendorService {
  constructor(
    @InjectRepository(EventVendor) private readonly eventVendorRepository: Repository<EventVendor>,
    @InjectRepository(Vendor) private readonly vendorRepository: Repository<Vendor>,
    @InjectRepository(Item) private readonly itemRepository: Repository<Item>,
    private readonly access: PlanAccessService,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(query: EventVendorListQuery, user: UserPayload): Promise<EventVendor[]> {
    this.access.requireParentFilter(Boolean(query.eventId || query.ids), 'eventId or ids');
    const where = buildWhere<EventVendor>(query, { idLists: ['eventId', 'vendorId'], equals: [] });
    const eventIds =
      query.eventId ?? [...new Set((await this.eventVendorRepository.findBy({ id: In(query.ids!) })).map((r) => r.eventId))];
    // Access scope last: only events the user may read
    where.eventId = In(await this.access.readableEventIds(eventIds, user));
    return this.eventVendorRepository.find({ where, order: { createdAt: 'ASC' } });
  }

  /** Replace the vendors of an event. A vendor still used by an item of the event cannot be removed. */
  async set(body: SetEventVendorsBody, user: UserPayload): Promise<EventVendor[]> {
    const { event, plan } = await this.access.getWritableEvent(body.eventId, user);
    const wanted = [...new Set(body.vendorIds)];

    if (wanted.length) {
      const vendors = await this.vendorRepository.findBy({ id: In(wanted), deletedAt: IsNull() });
      if (vendors.length !== wanted.length || vendors.some((v) => !canSeeVendor(v, plan.clubId))) {
        throw new UnprocessableEntityException('Every vendor must be one of your club (or a shared one)');
      }
    }

    const current = await this.eventVendorRepository.findBy({ eventId: event.id });
    const removed = current.filter((r) => !wanted.includes(r.vendorId));
    if (removed.length) {
      const used = await this.itemRepository.find({
        where: { eventId: event.id, vendorId: In(removed.map((r) => r.vendorId)), deletedAt: IsNull() },
        select: { id: true, name: true },
      });
      if (used.length) {
        throw new ConflictException(`Still used by: ${used.map((i) => i.name).join(', ')}. Change the vendor of these items first.`);
      }
    }
    const added = wanted.filter((id) => !current.some((r) => r.vendorId === id));
    if (!removed.length && !added.length) return current;

    await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(EventVendor);
      if (removed.length) await repo.delete({ id: In(removed.map((r) => r.id)) });
      if (added.length) await repo.save(added.map((vendorId) => repo.create({ eventId: event.id, vendorId })));
      await PlanAccessService.touchEvent(manager, event);
    });
    return this.eventVendorRepository.find({ where: { eventId: event.id }, order: { createdAt: 'ASC' } });
  }
}

// ─── Controller / module ────────────────────────────────────────────────────

@Controller('event-vendors')
export class EventVendorController {
  constructor(private readonly eventVendorService: EventVendorService) {}

  @Get()
  async findAll(@Query() query: EventVendorListQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Get event vendors successfully', data: { eventVendors: await this.eventVendorService.findAll(query, user) } };
  }

  @Put()
  async set(@Body() body: SetEventVendorsBodyDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Update event vendors successfully', data: { eventVendors: await this.eventVendorService.set(body, user) } };
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([EventVendor, Vendor, Item])],
  controllers: [EventVendorController],
  providers: [EventVendorService],
})
export class EventVendorModule {}
