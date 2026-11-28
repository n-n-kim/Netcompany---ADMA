import { Injectable } from '@nestjs/common';
import { In } from 'typeorm';
import { PlanAccessService } from 'src/common/access/plan-access.service';
import { PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { buildWhere } from 'src/common/zod/list.zod';
import { OccurrenceListQuery } from '../dto/queries/occurrence-list-query.dto';
import { Occurrence } from '../entities/occurrence.entity';
import { OccurrenceRepository } from '../repositories/occurrence.repository';

@Injectable()
export class OccurrenceService {
  constructor(
    private readonly occurrenceRepository: OccurrenceRepository,
    private readonly access: PlanAccessService,
  ) {}

  async findAll(query: OccurrenceListQuery, user: UserPayload): Promise<PaginationResult<Occurrence>> {
    this.access.requireParentFilter(Boolean(query.eventId || query.ids), 'eventId or ids');
    const where = buildWhere<Occurrence>(query, {
      idLists: ['eventId'],
      equals: ['occurrenceDate', 'startTime', 'endTime', 'source', 'status', 'note'],
    });
    const eventIds =
      query.eventId ??
      [...new Set((await this.occurrenceRepository.findBy({ id: In(query.ids!) })).map((o) => o.eventId))];
    where.eventId = In(await this.access.readableEventIds(eventIds, user));
    return this.occurrenceRepository.findWithPagination({
      where,
      order: { occurrenceDate: 'ASC' },
      page: query.page,
      limit: query.limit,
    });
  }
}
