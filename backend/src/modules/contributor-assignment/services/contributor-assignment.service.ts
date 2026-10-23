import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, In, Repository } from 'typeorm';
import { ContributorAssignmentRepository } from '../repositories/contributor-assignment.repository';
import { ContributorAssignment } from '../entities/contributor-assignment.entity';
import { Event } from '../../event/entities/event.entity';
import { User } from '../../user/entities/user.entity';
import { BudgetPlanVersion } from '../../budget-plan-version/entities/budget-plan-version.entity';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { FiscalYear } from '../../fiscal-year/entities/fiscal-year.entity';
import { BudgetPlanVersionStatus } from '../../budget-plan-version/enums/budget-plan-version-status.enum';
import { ContributorAssignmentListQuery } from '../dtos/queries/contributor-assignment-list-query.dto';
import {
  CreateContributorAssignmentBody,
  PatchContributorAssignmentBody,
} from '../dtos/requests/contributor-assignment-requests.dto';
import { PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { isChairmanOrFc, isClubOwner } from 'src/common/utils/role';
import { isFiscalYearEnded } from 'src/common/utils/fiscal-year';

@Injectable()
export class ContributorAssignmentService {
  constructor(
    private readonly contributorRepository: ContributorAssignmentRepository,
    @InjectRepository(Event) private readonly eventRepository: Repository<Event>,
    @InjectRepository(User) private readonly userRepository: Repository<User>,
    @InjectRepository(BudgetPlanVersion) private readonly versionRepository: Repository<BudgetPlanVersion>,
    @InjectRepository(BudgetPlan) private readonly planRepository: Repository<BudgetPlan>,
    @InjectRepository(FiscalYear) private readonly fiscalYearRepository: Repository<FiscalYear>,
  ) {}

  // ─── GET /contributor-assignments ─────────────────────────────────────────

  async findAll(
    query: ContributorAssignmentListQuery,
    currentUser: UserPayload,
  ): Promise<PaginationResult<ContributorAssignment>> {
    if (!query.eventId && !query.ids) {
      throw new BadRequestException('eventId or ids is required');
    }

    const where: FindOptionsWhere<ContributorAssignment> = {};
    if (query.ids) where.id = In(query.ids);
    if (query.eventId) where.eventId = In(query.eventId);
    if (query.userId) where.userId = In(query.userId);
    if (query.role !== undefined) where.role = query.role;
    if (query.responsibility !== undefined) where.responsibility = query.responsibility;
    if (query.createdAt) where.createdAt = new Date(query.createdAt);
    if (query.updatedAt) where.updatedAt = new Date(query.updatedAt);

    // Giới hạn quyền áp sau cùng, nhưng TRƯỚC khi phân trang để total/page đúng.
    const candidateEventIds =
      query.eventId ??
      [
        ...new Set(
          (await this.contributorRepository.find({ where: { id: In(query.ids!) }, select: { eventId: true } })).map(
            (a) => a.eventId,
          ),
        ),
      ];
    const readable = await this.readableEventIds(candidateEventIds, currentUser);
    if (!readable.size) {
      return { data: [], pagination: { total: 0, page: query.page, limit: query.limit, totalPages: 0 } };
    }
    where.eventId = In([...readable]);

    return this.contributorRepository.findWithPagination({
      where,
      order: { createdAt: 'ASC' },
      page: query.page,
      limit: query.limit,
    });
  }

  // ─── GET /contributor-assignments/:id ─────────────────────────────────────

  async findOne(id: string, currentUser: UserPayload): Promise<ContributorAssignment> {
    const assignment = await this.contributorRepository.findOneBy({ id });
    if (!assignment) throw new NotFoundException('Contributor assignment not found');
    const readable = await this.readableEventIds([assignment.eventId], currentUser);
    if (!readable.has(assignment.eventId)) throw new NotFoundException('Contributor assignment not found');
    return assignment;
  }

  // ─── POST /contributor-assignments ────────────────────────────────────────

  async create(body: CreateContributorAssignmentBody, currentUser: UserPayload): Promise<ContributorAssignment> {
    const { plan } = await this.ensureCanWriteEvent(body.eventId, currentUser);

    // userId phải là user thuộc đúng club của plan.
    const user = await this.userRepository.findOneBy({ id: body.userId });
    if (!user || user.clubId !== plan.clubId) {
      throw new BadRequestException('User does not belong to the club of this plan');
    }
    if (await this.contributorRepository.exists({ where: { eventId: body.eventId, userId: body.userId } })) {
      throw new ConflictException('User is already assigned to this event');
    }

    return this.contributorRepository.save(
      this.contributorRepository.create({
        eventId: body.eventId,
        userId: body.userId,
        role: body.role,
        responsibility: body.responsibility ?? null,
      }),
    );
  }

  // ─── PATCH /contributor-assignments/:id ───────────────────────────────────

  async update(
    id: string,
    body: PatchContributorAssignmentBody,
    currentUser: UserPayload,
  ): Promise<ContributorAssignment> {
    const assignment = await this.contributorRepository.findOneBy({ id });
    if (!assignment) throw new NotFoundException('Contributor assignment not found');
    await this.ensureCanWriteEvent(assignment.eventId, currentUser);

    if (body.role !== undefined) assignment.role = body.role;
    if (body.responsibility !== undefined) assignment.responsibility = body.responsibility;
    return this.contributorRepository.save(assignment);
  }

  // ─── DELETE /contributor-assignments/:id ──────────────────────────────────

  async remove(id: string, currentUser: UserPayload): Promise<void> {
    const assignment = await this.contributorRepository.findOneBy({ id });
    if (!assignment) throw new NotFoundException('Contributor assignment not found');
    await this.ensureCanWriteEvent(assignment.eventId, currentUser);
    await this.contributorRepository.delete({ id });
  }

  // ─── Kiểm tra quyền (xem mục 2 của task) ─────────────────────────────────

  private canReadVersion(version: BudgetPlanVersion, plan: BudgetPlan, user: UserPayload): boolean {
    const isOwner = isClubOwner(user) && user.clubId === plan.clubId;
    const isReviewer = isChairmanOrFc(user) && version.status !== BudgetPlanVersionStatus.DRAFT;
    return isOwner || isReviewer;
  }

  private async readableEventIds(eventIds: string[], user: UserPayload): Promise<Set<string>> {
    if (!eventIds.length) return new Set();
    const events = await this.eventRepository.findBy({ id: In(eventIds) });
    const versions = await this.versionRepository.findBy({
      id: In([...new Set(events.map((e) => e.budgetPlanVersionId))]),
    });
    const plans = await this.planRepository.findBy({
      id: In([...new Set(versions.map((v) => v.budgetPlanId))]),
    });
    const versionById = new Map(versions.map((v) => [v.id, v]));
    const planById = new Map(plans.map((p) => [p.id, p]));
    return new Set(
      events
        .filter((e) => {
          const version = versionById.get(e.budgetPlanVersionId);
          const plan = version && planById.get(version.budgetPlanId);
          return version && plan && this.canReadVersion(version, plan, user);
        })
        .map((e) => e.id),
    );
  }

  /** Lỗi theo thứ tự 404 → 403 → 409 (không phải DRAFT) → 409 (fiscal year đã kết thúc). */
  private async ensureCanWriteEvent(eventId: string, user: UserPayload): Promise<{ event: Event; plan: BudgetPlan }> {
    const event = await this.eventRepository.findOneBy({ id: eventId });
    if (!event) throw new NotFoundException('Event not found');

    const version = await this.versionRepository.findOneBy({ id: event.budgetPlanVersionId });
    const plan = version && (await this.planRepository.findOneBy({ id: version.budgetPlanId }));
    if (!version || !plan || !this.canReadVersion(version, plan, user)) {
      throw new NotFoundException('Event not found');
    }
    if (!isClubOwner(user) || user.clubId !== plan.clubId) {
      throw new ForbiddenException('Only the club owner can edit this plan');
    }
    if (version.status !== BudgetPlanVersionStatus.DRAFT) {
      throw new ConflictException('This version has been submitted and can no longer be edited');
    }
    const fiscalYear = await this.fiscalYearRepository.findOneBy({ id: plan.fiscalYearId });
    if (!fiscalYear || isFiscalYearEnded(fiscalYear)) {
      throw new ConflictException('The fiscal year has ended');
    }
    return { event, plan };
  }
}
