import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, In } from 'typeorm';
import { assertCanStillCancel } from 'src/common/utils/session-cutoff';
import { isChairmanOrFc } from 'src/common/utils/role';
import { CancellationRequest } from '../../session-workspace/entities/cancellation-request.entity';
import { CancellationStatus } from '../../session-workspace/enums/cancellation-status.enum';
import { CancelOccurrenceBody } from '../dto/requests/cancel-occurrence-body.dto';
import { OccurrenceStatus } from '../enums/occurrence.enum';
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
    private readonly dataSource: DataSource,
  ) {}

  /**
   * Operation phase: Chairman / FC call off a session that has not happened yet.
   * A cancellation the club asked for and still waiting is closed as approved.
   */
  async cancel(id: string, body: CancelOccurrenceBody, user: UserPayload): Promise<Occurrence> {
    if (!isChairmanOrFc(user)) throw new ForbiddenException('Only the Chairman or FC can cancel a session');
    const occurrence = await this.occurrenceRepository.findOneBy({ id });
    if (!occurrence) throw new NotFoundException('Session not found');
    const { event } = await this.access.getReadableEvent(occurrence.eventId, user).catch(() => {
      throw new NotFoundException('Session not found');
    });
    if (occurrence.status !== OccurrenceStatus.SCHEDULED) throw new ConflictException('Only a scheduled session can be cancelled');
    // only up to 12 hours before it starts
    assertCanStillCancel(occurrence.occurrenceDate, occurrence.startTime ?? event.startTime);

    return this.dataSource.transaction(async (manager) => {
      occurrence.status = OccurrenceStatus.CANCELLED;
      occurrence.note = body.note;
      const saved = await manager.getRepository(Occurrence).save(occurrence);
      await manager.getRepository(CancellationRequest).update(
        { occurrenceId: occurrence.id, status: CancellationStatus.PENDING },
        { status: CancellationStatus.APPROVED, decidedBy: user.userId, decidedAt: new Date(), decisionNote: body.note },
      );
      return saved;
    });
  }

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
