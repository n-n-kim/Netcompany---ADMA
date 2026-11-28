import { Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { DataSource, In } from 'typeorm';
import { PlanAccessService } from 'src/common/access/plan-access.service';
import { PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { buildWhere } from 'src/common/zod/list.zod';
import { AgendaItemListQuery } from '../dto/queries/agenda-item-list-query.dto';
import { CreateAgendaItemBody } from '../dto/requests/create-agenda-item-body.dto';
import { PatchAgendaItemBody } from '../dto/requests/patch-agenda-item-body.dto';
import { ReorderAgendaBody } from '../dto/requests/reorder-agenda-body.dto';
import { AgendaItem } from '../entities/agenda-item.entity';
import { AgendaItemRepository } from '../repositories/agenda-item.repository';

@Injectable()
export class AgendaItemService {
  constructor(
    private readonly agendaRepository: AgendaItemRepository,
    private readonly access: PlanAccessService,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(query: AgendaItemListQuery, user: UserPayload): Promise<PaginationResult<AgendaItem>> {
    this.access.requireParentFilter(Boolean(query.eventId || query.ids), 'eventId or ids');
    const where = buildWhere<AgendaItem>(query, {
      idLists: ['eventId'],
      equals: ['sortOrder', 'startTime', 'endTime', 'title', 'description'],
    });
    const eventIds =
      query.eventId ?? [...new Set((await this.agendaRepository.findBy({ id: In(query.ids!) })).map((a) => a.eventId))];
    where.eventId = In(await this.access.readableEventIds(eventIds, user));
    return this.agendaRepository.findWithPagination({
      where,
      order: { sortOrder: 'ASC', startTime: 'ASC' },
      page: query.page,
      limit: query.limit,
    });
  }

  async create(body: CreateAgendaItemBody, user: UserPayload): Promise<AgendaItem> {
    const { event } = await this.access.getWritableEvent(body.eventId, user);
    this.checkTimes(body.startTime, body.endTime);
    const sortOrder = body.sortOrder ?? (await this.agendaRepository.count({ where: { eventId: event.id } }));
    return this.dataSource.transaction(async (manager) => {
      await PlanAccessService.touchEvent(manager, event);
      const repo = manager.getRepository(AgendaItem);
      return repo.save(
        repo.create({
          eventId: event.id,
          sortOrder,
          startTime: body.startTime ?? null,
          endTime: body.endTime ?? null,
          title: body.title,
          description: body.description ?? null,
        }),
      );
    });
  }

  async update(id: string, body: PatchAgendaItemBody, user: UserPayload): Promise<AgendaItem> {
    const agenda = await this.agendaRepository.findOneBy({ id });
    if (!agenda) throw new NotFoundException('Agenda item not found');
    const { event } = await this.access.getWritableEvent(agenda.eventId, user);
    for (const [key, value] of Object.entries(body)) {
      if (value !== undefined) (agenda as any)[key] = value;
    }
    this.checkTimes(agenda.startTime, agenda.endTime);
    return this.dataSource.transaction(async (manager) => {
      await PlanAccessService.touchEvent(manager, event);
      return manager.getRepository(AgendaItem).save(agenda);
    });
  }

  async reorder(body: ReorderAgendaBody, user: UserPayload): Promise<AgendaItem[]> {
    const { event } = await this.access.getWritableEvent(body.eventId, user);
    const rows = await this.agendaRepository.findBy({ eventId: event.id });
    const known = new Set(rows.map((r) => r.id));
    if (body.ids.length !== rows.length || body.ids.some((id) => !known.has(id))) {
      throw new UnprocessableEntityException('ids must list every agenda item of the event exactly once');
    }
    await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(AgendaItem);
      for (const [index, id] of body.ids.entries()) await repo.update({ id }, { sortOrder: index });
      await PlanAccessService.touchEvent(manager, event);
    });
    return this.agendaRepository.find({ where: { eventId: event.id }, order: { sortOrder: 'ASC' } });
  }

  async remove(id: string, user: UserPayload): Promise<void> {
    const agenda = await this.agendaRepository.findOneBy({ id });
    if (!agenda) throw new NotFoundException('Agenda item not found');
    const { event } = await this.access.getWritableEvent(agenda.eventId, user);
    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(AgendaItem).delete({ id });
      await PlanAccessService.touchEvent(manager, event);
    });
  }

  private checkTimes(start?: string | null, end?: string | null): void {
    if (start && end && end <= start) throw new UnprocessableEntityException('endTime must be after startTime');
  }

}
