import { ConflictException, Injectable } from '@nestjs/common';
import { IsNull, Not } from 'typeorm';
import { PlanAccessService } from 'src/common/access/plan-access.service';
import { PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { isChairmanOrFc, isInClub } from 'src/common/utils/role';
import { buildWhere } from 'src/common/zod/list.zod';
import { AdhocRequestListQuery } from '../dto/queries/adhoc-request-list-query.dto';
import { AdhocRequest } from '../entities/adhoc-request.entity';
import { AdhocRequestStatus } from '../enums/adhoc-request-status.enum';
import { AdhocRequestRepository } from '../repositories/adhoc-request.repository';

/**
 * Ad-hoc requests: an event a club adds during the operation year, one event per request.
 * A request is created together with its event (POST /events { adhoc: true }, see
 * createAdhocRequest), named after it, and submitted through POST /review-submissions.
 * It always belongs to the fiscal year being operated (e.g. FY2026 during 2026, while FY2027
 * is being planned) and to the owner's club.
 */
@Injectable()
export class AdhocRequestService {
  constructor(
    private readonly adhocRepository: AdhocRequestRepository,
    private readonly access: PlanAccessService,
  ) {}

  async findAll(query: AdhocRequestListQuery, user: UserPayload): Promise<PaginationResult<AdhocRequest>> {
    const where = buildWhere<AdhocRequest>(query, {
      idLists: ['clubId', 'fiscalYearId', 'latestSubmissionId', 'approvedSubmissionId', 'createdById'],
      equals: ['code', 'title', 'status', 'approvedTotal'],
    });
    const none = { data: [], pagination: { total: 0, page: query.page, limit: query.limit, totalPages: 0 } };
    // Access scope last: a club member sees the own club; Chairman / FC what was submitted.
    if (isInClub(user)) {
      if (!user.clubId) return none;
      where.clubId = user.clubId;
    } else if (isChairmanOrFc(user)) {
      if (!query.latestSubmissionId) where.latestSubmissionId = Not(IsNull());
    } else {
      return none;
    }
    return this.adhocRepository.findWithPagination({ where, order: { createdAt: 'DESC' }, page: query.page, limit: query.limit });
  }

  async findOne(id: string, user: UserPayload): Promise<AdhocRequest> {
    return this.access.getReadableAdhoc(id, user);
  }

  /** Only a request never submitted can be deleted (its event goes with it, ON DELETE CASCADE). */
  async remove(id: string, user: UserPayload): Promise<void> {
    const { request } = await this.access.getWritableAdhoc(id, user);
    if (request.status !== AdhocRequestStatus.DRAFT || request.latestSubmissionId) {
      throw new ConflictException('A request that was already submitted cannot be deleted');
    }
    await this.adhocRepository.delete({ id: request.id });
  }
}
