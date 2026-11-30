import { Injectable, NotFoundException, ForbiddenException, UnprocessableEntityException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { UserPayload } from 'src/common/types/user-payload';
import { isInClub, isChairmanOrFc } from 'src/common/utils/role';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { BudgetPlanStatus } from '../../budget-plan/enums/budget-plan-status.enum';
import { Event } from '../../event/entities/event.entity';
import { Occurrence } from '../../occurrence/entities/occurrence.entity';
import { OccurrenceStatus } from '../../occurrence/enums/occurrence.enum';
import { User } from '../../user/entities/user.entity';
import { Assignment } from '../../assignment/entities/assignment.entity';
import { AdhocRequest } from '../../adhoc-request/entities/adhoc-request.entity';
import { AdhocRequestStatus } from '../../adhoc-request/enums/adhoc-request-status.enum';

/**
 * Event operation, per session: milestones + tasks, threads + comments, cancellation requests.
 *
 * Read: members of the event's club, Chairman / FC, once the plan is run (OPERATING / CLOSED)
 * and the date is a scheduled session.
 * Write: milestones / tasks by members of the club; threads / comments by anyone who can read;
 * a cancellation is asked by the club owner and decided by Chairman / FC.
 */

export const OPERABLE = [BudgetPlanStatus.OPERATING, BudgetPlanStatus.CLOSED];
export const SESSION_STATUSES = [OccurrenceStatus.SCHEDULED, OccurrenceStatus.COMPLETED, OccurrenceStatus.CANCELLED];

/** plan: the budget plan or the ad-hoc request the session's event belongs to (its club). */
export type SessionContext = { occurrence: Occurrence; event: Event; plan: { clubId: string }; member: boolean };

// ─── access ──────────────────────────────────────────────────────────────────

@Injectable()
export class SessionAccess {
  constructor(
    @InjectRepository(Occurrence) private readonly occurrenceRepository: Repository<Occurrence>,
    @InjectRepository(Event) private readonly eventRepository: Repository<Event>,
    @InjectRepository(BudgetPlan) private readonly planRepository: Repository<BudgetPlan>,
    @InjectRepository(User) private readonly userRepository: Repository<User>,
    @InjectRepository(Assignment) private readonly assignmentRepository: Repository<Assignment>,
    @InjectRepository(AdhocRequest) private readonly adhocRepository: Repository<AdhocRequest>,
  ) {}

  async get(occurrenceId: string, user: UserPayload): Promise<SessionContext> {
    const occurrence = await this.occurrenceRepository.findOneBy({ id: occurrenceId });
    const event = occurrence && (await this.eventRepository.findOneBy({ id: occurrence.eventId }));
    // A session of a plan being run, or of an approved ad-hoc event
    let plan: { clubId: string } | null = null;
    let running = false;
    if (event?.budgetPlanId) {
      const p = await this.planRepository.findOneBy({ id: event.budgetPlanId });
      plan = p;
      running = Boolean(p && OPERABLE.includes(p.status));
    } else if (event?.adhocRequestId) {
      const r = await this.adhocRepository.findOneBy({ id: event.adhocRequestId });
      plan = r;
      running = r?.status === AdhocRequestStatus.APPROVED;
    }
    const member = Boolean(plan && isInClub(user) && user.clubId === plan.clubId);
    if (
      !occurrence ||
      !event ||
      !plan ||
      !running ||
      !SESSION_STATUSES.includes(occurrence.status) ||
      !(member || isChairmanOrFc(user))
    ) {
      throw new NotFoundException('Session not found');
    }
    return { occurrence, event, plan, member };
  }

  /** The session's club members do the work; the board only reads. */
  async getWorkable(occurrenceId: string, user: UserPayload): Promise<SessionContext> {
    const ctx = await this.get(occurrenceId, user);
    if (!ctx.member) throw new ForbiddenException('Only members of the club can change this session');
    return ctx;
  }

  /** Readable ones among the given session ids (each checked like get()). */
  async readableIds(occurrenceIds: string[], user: UserPayload): Promise<string[]> {
    const ok: string[] = [];
    for (const id of new Set(occurrenceIds)) {
      try {
        await this.get(id, user);
        ok.push(id);
      } catch {
        /* not readable: left out */
      }
    }
    return ok;
  }

  /** Assignees must belong to the session's club. */
  /** A task can only go to people added to the event (its team, Event Info › Contributors). */
  async checkAssignees(userIds: string[], eventId: string): Promise<void> {
    if (!userIds.length) return;
    const found = await this.assignmentRepository.count({ where: { eventId, userId: In([...new Set(userIds)]) } });
    if (found !== new Set(userIds).size) throw new UnprocessableEntityException('Assignees must be added to the event first');
  }
}
