import { Injectable, UnprocessableEntityException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, In, IsNull } from 'typeorm';
import { PlanAccessService } from 'src/common/access/plan-access.service';
import { UserPayload } from 'src/common/types/user-payload';
import { buildWhere } from 'src/common/zod/list.zod';
import { Item } from '../../item/entities/item.entity';
import { Vendor } from '../../vendor/entities/vendor.entity';
import { canSeeVendor } from '../../vendor/services/vendor.service';
import { EventVendorListQuery } from '../dto/queries/event-vendor-list-query.dto';
import { SetEventVendorsBody } from '../dto/requests/set-event-vendors-body.dto';
import { EventVendor } from '../entities/event-vendor.entity';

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
