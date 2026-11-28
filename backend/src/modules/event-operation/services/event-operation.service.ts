import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, FindOptionsWhere, In, Not, ILike } from 'typeorm';
import { itemBudgets } from 'src/common/budget/budget';
import { ApprovalState } from 'src/common/enums/approval-state.enum';
import { UserPayload } from 'src/common/types/user-payload';
import { isInClub, isChairmanOrFc } from 'src/common/utils/role';
import { Assignment } from '../../assignment/entities/assignment.entity';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { BudgetPlanStatus } from '../../budget-plan/enums/budget-plan-status.enum';
import { Club } from '../../club/entities/club.entity';
import { Event } from '../../event/entities/event.entity';
import { ItemSelection } from '../../item-selection/entities/item-selection.entity';
import { Item } from '../../item/entities/item.entity';
import { Occurrence } from '../../occurrence/entities/occurrence.entity';
import { OccurrenceStatus } from '../../occurrence/enums/occurrence.enum';
import { CancellationRequest } from '../../session-workspace/entities/cancellation-request.entity';
import { CancellationStatus } from '../../session-workspace/enums/cancellation-status.enum';
import { EventOperationQuery } from '../dto/queries/event-operation-query.dto';
import { OperationEvent } from '../dto/responses/operation-event.response';
import { OperationSession } from '../dto/responses/operation-session.response';
import { SessionState } from '../enums/session-state.enum';

/** Plans whose events are run: the year started (OPERATING) or ended (CLOSED). */
export const OPERABLE = [BudgetPlanStatus.OPERATING, BudgetPlanStatus.CLOSED];
/** Only dates that were scheduled for the operation (PLANNED / EXCLUDED belong to planning). */
export const SCHEDULED_STATUSES = [OccurrenceStatus.SCHEDULED, OccurrenceStatus.COMPLETED, OccurrenceStatus.CANCELLED];

/** Date (yyyy-mm-dd) and time (HH:mm) now in Vietnam. */
export function nowIct(at = new Date()): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` };
}

/** start / end are the session's own times, else the event's (HH:mm or HH:mm:ss). */
export function sessionState(
  status: string,
  date: string,
  start: string | null,
  end: string | null,
  now: { date: string; time: string },
): SessionState | null {
  if (status === OccurrenceStatus.CANCELLED) return SessionState.CANCELLED;
  if (status === OccurrenceStatus.COMPLETED) return SessionState.COMPLETED;
  if (status !== OccurrenceStatus.SCHEDULED) return null; // PLANNED / EXCLUDED: not part of the operation
  if (date > now.date) return SessionState.UPCOMING;
  if (date < now.date) return SessionState.COMPLETED;
  const from = start?.slice(0, 5) ?? '00:00';
  const to = end?.slice(0, 5) ?? '24:00';
  if (now.time < from) return SessionState.UPCOMING;
  return now.time < to ? SessionState.ONGOING : SessionState.COMPLETED;
}

@Injectable()
export class EventOperationService {
  constructor(
    @InjectRepository(BudgetPlan) private readonly planRepository: Repository<BudgetPlan>,
    @InjectRepository(Club) private readonly clubRepository: Repository<Club>,
    @InjectRepository(Event) private readonly eventRepository: Repository<Event>,
    @InjectRepository(Occurrence) private readonly occurrenceRepository: Repository<Occurrence>,
    @InjectRepository(Item) private readonly itemRepository: Repository<Item>,
    @InjectRepository(ItemSelection) private readonly selectionRepository: Repository<ItemSelection>,
    @InjectRepository(Assignment) private readonly assignmentRepository: Repository<Assignment>,
    @InjectRepository(CancellationRequest) private readonly cancellationRepository: Repository<CancellationRequest>,
  ) {}

  async board(query: EventOperationQuery, user: UserPayload): Promise<{ events: OperationEvent[]; sessions: OperationSession[] }> {
    const empty = { events: [], sessions: [] };
    const planWhere: FindOptionsWhere<BudgetPlan> = { status: In(OPERABLE) };
    if (query.fiscalYearId) planWhere.fiscalYearId = query.fiscalYearId;
    if (query.clubId) planWhere.clubId = In(query.clubId);
    // Access scope last: a club member only sees the own club, whatever was asked
    if (isInClub(user)) {
      if (!user.clubId) return empty;
      planWhere.clubId = user.clubId;
    } else if (!isChairmanOrFc(user)) return empty;

    const plans = await this.planRepository.find({ where: planWhere, select: { id: true, clubId: true } });
    if (!plans.length) return empty;
    const clubOfPlan = new Map(plans.map((p) => [p.id, p.clubId]));

    // Unapproved additions (DRAFT) are not run yet
    const only = query.occurrenceId ? await this.occurrenceRepository.findOneBy({ id: query.occurrenceId }) : null;
    if (query.occurrenceId && !only) return empty;
    let events = await this.eventRepository.find({
      where: {
        budgetPlanId: In(plans.map((p) => p.id)),
        approvalState: Not(ApprovalState.DRAFT),
        ...(only ? { id: only.eventId } : {}),
      },
      order: { startDate: 'ASC', title: 'ASC' },
    });
    if (query.search) {
      const term = query.search.toLowerCase();
      const clubs = await this.clubRepository.find({ where: { name: ILike(`%${query.search}%`) }, select: { id: true } });
      const matchingClubs = new Set(clubs.map((c) => c.id));
      events = events.filter((e) => e.title.toLowerCase().includes(term) || matchingClubs.has(clubOfPlan.get(e.budgetPlanId)!));
    }
    if (!events.length) return empty;
    const eventIds = events.map((e) => e.id);

    const [occurrences, items, assignments] = await Promise.all([
      this.occurrenceRepository.find({
        where: { eventId: In(eventIds), status: In(SCHEDULED_STATUSES) },
        order: { occurrenceDate: 'ASC', startTime: 'ASC' },
      }),
      this.itemRepository.findBy({ eventId: In(eventIds) }),
      this.assignmentRepository.find({
        where: { eventId: In(eventIds) },
        select: { id: true, eventId: true, userId: true, responsibility: true },
        order: { createdAt: 'ASC' },
      }),
    ]);
    const pending = occurrences.length
      ? await this.cancellationRepository.find({
          where: { occurrenceId: In(occurrences.map((o) => o.id)), status: CancellationStatus.PENDING },
          select: { id: true, occurrenceId: true },
        })
      : [];
    const pendingIds = new Set(pending.map((p) => p.occurrenceId));
    const selections = items.length ? await this.selectionRepository.findBy({ itemId: In(items.map((i) => i.id)) }) : [];

    const lines = itemBudgets(events, occurrences, items, selections);
    const budgetOf = new Map<string, number>();
    const itemsOf = new Map<string, number>();
    for (const line of lines) {
      for (const [occurrenceId, amount] of Object.entries(line.perOccurrence)) {
        budgetOf.set(occurrenceId, (budgetOf.get(occurrenceId) ?? 0) + amount);
        itemsOf.set(occurrenceId, (itemsOf.get(occurrenceId) ?? 0) + 1);
      }
    }

    const now = nowIct();
    const eventById = new Map(events.map((e) => [e.id, e]));
    const seq = new Map<string, number>();
    const all: OperationSession[] = occurrences.map((o) => ({
      id: o.id,
      eventId: o.eventId,
      occurrenceDate: o.occurrenceDate,
      startTime: o.startTime,
      endTime: o.endTime,
      status: o.status,
      state: sessionState(
        o.status,
        o.occurrenceDate,
        o.startTime ?? eventById.get(o.eventId)!.startTime,
        o.endTime ?? eventById.get(o.eventId)!.endTime,
        now,
      )!,
      note: o.note,
      budget: budgetOf.get(o.id) ?? 0,
      itemCount: itemsOf.get(o.id) ?? 0,
      // occurrences come sorted by date
      sequenceNo: seq.set(o.eventId, (seq.get(o.eventId) ?? 0) + 1).get(o.eventId)!,
      pendingCancellation: pendingIds.has(o.id),
    }));

    const states = query.state ? new Set(query.state) : null;
    const sessions = all.filter(
      (s) =>
        (!query.occurrenceId || s.id === query.occurrenceId) &&
        (!states || states.has(s.state)) &&
        (!query.from || s.occurrenceDate >= query.from) &&
        (!query.to || s.occurrenceDate <= query.to),
    );
    const shown = new Set(sessions.map((s) => s.eventId));

    const teamOf = new Map<string, Array<{ userId: string; responsibility: string }>>();
    for (const a of assignments) teamOf.set(a.eventId, [...(teamOf.get(a.eventId) ?? []), { userId: a.userId, responsibility: a.responsibility }]);

    const result: OperationEvent[] = events
      // an event shows only with at least one scheduled session matching the filters
      .filter((e) => shown.has(e.id))
      .map((e) => {
        const own = all.filter((s) => s.eventId === e.id);
        const counts = { UPCOMING: 0, ONGOING: 0, COMPLETED: 0, CANCELLED: 0 } as Record<SessionState, number>;
        for (const s of own) counts[s.state]++;
        return {
          id: e.id,
          budgetPlanId: e.budgetPlanId,
          clubId: clubOfPlan.get(e.budgetPlanId)!,
          title: e.title,
          location: e.location,
          frequency: e.frequency,
          recurrenceRule: e.recurrenceRule,
          expectedParticipants: e.expectedParticipants,
          startDate: e.startDate,
          endDate: e.endDate,
          startTime: e.startTime,
          endTime: e.endTime,
          budget: own.reduce((sum, s) => sum + s.budget, 0),
          assigneeCount: teamOf.get(e.id)?.length ?? 0,
          team: teamOf.get(e.id) ?? [],
          nextSessionDate:
            own.find((s) => s.state === SessionState.ONGOING || s.state === SessionState.UPCOMING)?.occurrenceDate ?? null,
          counts,
        };
      });
    return { events: result, sessions: sessions.filter((s) => result.some((e) => e.id === s.eventId)) };
  }
}
