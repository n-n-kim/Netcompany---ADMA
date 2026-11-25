import { Controller, Get, Injectable, Module, Query } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { createZodDto } from 'nestjs-zod';
import { In } from 'typeorm';
import { z } from 'zod';
import { BaseRepository, PaginationResult } from 'src/common/repository/base.repository';
import { repositoryProvider } from 'src/common/repository/repository.provider';
import { PlanAccessService } from 'src/common/access/plan-access.service';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { UserPayload } from 'src/common/types/user-payload';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { buildWhere, timestampFilterShape } from 'src/common/zod/list.zod';
import { Occurrence } from './entities/occurrence.entity';
import { OccurrenceSource, OccurrenceStatus } from './enums/occurrence.enum';

/**
 * Dates of events. During planning they are written only through POST/PATCH /events
 * (the frontend keeps them in state), so this module only lists them.
 * PATCH for the operation phase (COMPLETED / CANCELLED) comes with the operation feature.
 */
export const occurrenceListQuerySchema = z.object({
  ...paginationQueryShape,
  limit: z.coerce.number().int().min(1).max(500).default(500),
  ids: uuidList.optional(),
  eventId: uuidList.optional(),
  occurrenceDate: z.iso.date().optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  source: z.enum(OccurrenceSource).optional(),
  status: z.enum(OccurrenceStatus).optional(),
  note: z.string().optional(),
  ...timestampFilterShape,
});
export type OccurrenceListQuery = z.infer<typeof occurrenceListQuerySchema>;
export class OccurrenceListQueryDto extends createZodDto(occurrenceListQuerySchema) {}

export class OccurrenceRepository extends BaseRepository<Occurrence> {}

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

@Controller('occurrences')
export class OccurrenceController {
  constructor(private readonly occurrenceService: OccurrenceService) {}

  @Get()
  async findAll(@Query() query: OccurrenceListQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const result = await this.occurrenceService.findAll(query, user);
    return { message: 'Get occurrence list successfully', data: { occurrences: result.data, pagination: result.pagination } };
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Occurrence])],
  controllers: [OccurrenceController],
  providers: [repositoryProvider(OccurrenceRepository, Occurrence), OccurrenceService],
})
export class OccurrenceModule {}
