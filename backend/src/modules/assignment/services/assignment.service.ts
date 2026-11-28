import { Injectable, UnprocessableEntityException, ConflictException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, In } from 'typeorm';
import { PlanAccessService } from 'src/common/access/plan-access.service';
import { RoleName } from 'src/common/enums/role-name.enum';
import { PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { buildWhere, isUniqueViolation } from 'src/common/zod/list.zod';
import { User } from '../../user/entities/user.entity';
import { AssignmentListQuery } from '../dto/queries/assignment-list-query.dto';
import { CreateAssignmentBody } from '../dto/requests/create-assignment-body.dto';
import { PatchAssignmentBody } from '../dto/requests/patch-assignment-body.dto';
import { Assignment } from '../entities/assignment.entity';
import { AssignmentRepository } from '../repositories/assignment.repository';

@Injectable()
export class AssignmentService {
  constructor(
    private readonly assignmentRepository: AssignmentRepository,
    @InjectRepository(User) private readonly userRepository: Repository<User>,
    private readonly access: PlanAccessService,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(query: AssignmentListQuery, user: UserPayload): Promise<PaginationResult<Assignment>> {
    this.access.requireParentFilter(Boolean(query.eventId || query.ids), 'eventId or ids');
    const where = buildWhere<Assignment>(query, { idLists: ['eventId', 'userId'], equals: ['responsibility'] });
    const eventIds =
      query.eventId ??
      [...new Set((await this.assignmentRepository.findBy({ id: In(query.ids!) })).map((a) => a.eventId))];
    where.eventId = In(await this.access.readableEventIds(eventIds, user));
    return this.assignmentRepository.findWithPagination({
      where,
      order: { createdAt: 'ASC' },
      page: query.page,
      limit: query.limit,
    });
  }

  async create(body: CreateAssignmentBody, user: UserPayload): Promise<Assignment> {
    const { event, plan } = await this.access.getWritableEvent(body.eventId, user);
    const member = await this.userRepository.findOneBy({ id: body.userId });
    const allowedRoles = [RoleName.CONTRIBUTOR, RoleName.CLUB_OWNER];
    if (!member || member.clubId !== plan.clubId || !allowedRoles.includes(member.roleName)) {
      throw new UnprocessableEntityException('The contributor must be a member of the club');
    }
    try {
      return await this.dataSource.transaction(async (manager) => {
        await PlanAccessService.touchEvent(manager, event);
        const repo = manager.getRepository(Assignment);
        return repo.save(repo.create({ eventId: event.id, userId: member.id, responsibility: body.responsibility }));
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('This member is already assigned to the event');
      throw error;
    }
  }

  async update(id: string, body: PatchAssignmentBody, user: UserPayload): Promise<Assignment> {
    const assignment = await this.assignmentRepository.findOneBy({ id });
    if (!assignment) throw new NotFoundException('Assignment not found');
    const { event } = await this.access.getWritableEvent(assignment.eventId, user);
    assignment.responsibility = body.responsibility;
    return this.dataSource.transaction(async (manager) => {
      await PlanAccessService.touchEvent(manager, event);
      return manager.getRepository(Assignment).save(assignment);
    });
  }

  async remove(id: string, user: UserPayload): Promise<void> {
    const assignment = await this.assignmentRepository.findOneBy({ id });
    if (!assignment) throw new NotFoundException('Assignment not found');
    const { event } = await this.access.getWritableEvent(assignment.eventId, user);
    await this.dataSource.transaction(async (manager) => {
      // Hard delete: the unique (event_id, user_id) index must not keep the slot taken.
      await manager.getRepository(Assignment).delete({ id });
      await PlanAccessService.touchEvent(manager, event);
    });
  }
}
