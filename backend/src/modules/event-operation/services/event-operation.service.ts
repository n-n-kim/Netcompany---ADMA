import { Injectable } from '@nestjs/common';
import { AdhocRequest } from '../../adhoc-request/entities/adhoc-request.entity';
import { AdhocRequestStatus } from '../../adhoc-request/enums/adhoc-request-status.enum';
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
import { OperationBoard } from '../dto/responses/operation-board.response';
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
    @InjectRepository(AdhocRequest) private readonly adhocRepository: Repository<AdhocRequest>,
  ) {}

  async board(query: EventOperationQuery, user: UserPayload): Promise<OperationBoard> {
    const empty: OperationBoard = {
      events: [],
      sessions: [],
      pagination: { page: query.page ?? 1, limit: query.page ? query.limit : 0, total: 0, totalPages: 0 },
    };
    const planWhere: FindOptionsWhere<BudgetPlan> = { status: In(OPERABLE) };
    if (query.fiscalYearId) planWhere.fiscalYearId = query.fiscalYearId;
    if (query.clubId) planWhere.clubId = In(query.clubId);
    // Access scope last: a club member only sees the own club, whatever was asked
    if (isInClub(user)) {
      if (!user.clubId) return empty;
      planWhere.clubId = user.clubId;
    } else if (!isChairmanOrFc(user)) return empty;

    const plans = await this.planRepository.find({ where: planWhere, select: { id: true, clubId: true } });
    // Events added during the year by an approved ad-hoc request run like plan events (same club scope)
    const adhocWhere: FindOptionsWhere<AdhocRequest> = { status: AdhocRequestStatus.APPROVED };
    if (planWhere.fiscalYearId) adhocWhere.fiscalYearId = planWhere.fiscalYearId as string;
    if (planWhere.clubId) adhocWhere.clubId = planWhere.clubId as string;
    const requests = await this.adhocRepository.find({ where: adhocWhere, select: { id: true, clubId: true } });
    if (!plans.length && !requests.length) return empty;
    const clubOfOwner = new Map([...plans, ...requests].map((p) => [p.id, p.clubId]));
    const clubIdOf = (e: Event) => clubOfOwner.get((e.budgetPlanId ?? e.adhocRequestId)!)!;

    // Unapproved additions (DRAFT) are not run yet
    const only = query.occurrenceId ? await this.occurrenceRepository.findOneBy({ id: query.occurrenceId }) : null;
    if (query.occurrenceId && !only) return empty;
    const onlyEvent = only ? { id: only.eventId } : {};
    let events = await this.eventRepository.find({
      where: [
        { budgetPlanId: In(plans.map((p) => p.id)), approvalState: Not(ApprovalState.DRAFT), ...onlyEvent },
        { adhocRequestId: In(requests.map((r) => r.id)), approvalState: ApprovalState.APPROVED, ...onlyEvent },
      ],
      order: { startDate: 'ASC', title: 'ASC' },
    });
    const clubs = await this.clubRepository.find({
      where: { id: In([...new Set(clubOfOwner.values())]) },
      select: { id: true, name: true },
    });
    const clubName = new Map(clubs.map((c) => [c.id, c.name]));
    const clubOf = (e: Event) => clubName.get(clubIdOf(e)) ?? '';
    if (query.search) {
      const term = query.search.toLowerCase();
      events = events.filter((e) => e.title.toLowerCase().includes(term) || clubOf(e).toLowerCase().includes(term));
    }
    if (!events.length) return empty;

    // 1. Sessions of every event (light columns) to know which events match the filters
    const occurrences = await this.occurrenceRepository.find({
      where: { eventId: In(events.map((e) => e.id)), status: In(SCHEDULED_STATUSES) },
      select: { id: true, eventId: true, occurrenceDate: true, startTime: true, endTime: true, status: true, note: true },
      order: { occurrenceDate: 'ASC', startTime: 'ASC' },
    });
    const now = nowIct();
    const eventById = new Map(events.map((e) => [e.id, e]));
    const seq = new Map<string, number>();
    const all = occurrences.map((o) => ({
      o,
      state: sessionState(
        o.status,
        o.occurrenceDate,
        o.startTime ?? eventById.get(o.eventId)!.startTime,
        o.endTime ?? eventById.get(o.eventId)!.endTime,
        now,
      )!,
      // occurrences come sorted by date
      sequenceNo: seq.set(o.eventId, (seq.get(o.eventId) ?? 0) + 1).get(o.eventId)!,
    }));
    const states = query.state ? new Set(query.state) : null;
    const matching = all.filter(
      ({ o, state }) =>
        (!query.occurrenceId || o.id === query.occurrenceId) &&
        (!states || states.has(state)) &&
        (!query.from || o.occurrenceDate >= query.from) &&
        (!query.to || o.occurrenceDate <= query.to),
    );
    const shown = new Set(matching.map((m) => m.o.eventId));
    // An event shows only with at least one scheduled session matching the filters.
    // Sorted by club so the board's club groups stay together across pages (sort is stable: dates kept).
    const listed = events.filter((e) => shown.has(e.id)).sort((a, b) => clubOf(a).localeCompare(clubOf(b)));

    // 2. Only the requested page is priced and returned
    let total = listed.length;
    let pageEvents = query.page ? listed.slice((query.page - 1) * query.limit, query.page * query.limit) : listed;
    if (query.page && query.pageBy === 'club') {
      // a page = `limit` clubs (by name) with all their events, so every club of the page shows complete
      const clubIds = [...new Set(listed.map(clubIdOf))];
      total = clubIds.length;
      const inPage = new Set(clubIds.slice((query.page - 1) * query.limit, query.page * query.limit));
      pageEvents = listed.filter((e) => inPage.has(clubIdOf(e)));
    }
    const pagination = {
      page: query.page ?? 1,
      limit: query.page ? query.limit : total,
      total,
      totalPages: query.page ? Math.ceil(total / query.limit) : total ? 1 : 0,
    };
    if (!pageEvents.length) return { ...empty, pagination, eventCount: listed.length };
    const pageIds = [...new Set(pageEvents.map((e) => e.id))];
    const inPage = new Set(pageIds);
    const pageAll = all.filter((s) => inPage.has(s.o.eventId));
    const pageOccurrences = pageAll.map((s) => s.o);

    const [items, assignments, pending] = await Promise.all([
      this.itemRepository.findBy({ eventId: In(pageIds) }),
      this.assignmentRepository.find({
        where: { eventId: In(pageIds) },
        select: { id: true, eventId: true, userId: true, responsibility: true },
        order: { createdAt: 'ASC' },
      }),
      pageOccurrences.length
        ? this.cancellationRepository.find({
            where: { occurrenceId: In(pageOccurrences.map((o) => o.id)), status: CancellationStatus.PENDING },
            select: { id: true, occurrenceId: true },
          })
        : Promise.resolve([] as CancellationRequest[]),
    ]);
    const pendingIds = new Set(pending.map((p) => p.occurrenceId));
    const selections = items.length ? await this.selectionRepository.findBy({ itemId: In(items.map((i) => i.id)) }) : [];

    const budgetOf = new Map<string, number>();
    const itemsOf = new Map<string, number>();
    for (const line of itemBudgets(pageEvents, pageOccurrences, items, selections)) {
      for (const [occurrenceId, amount] of Object.entries(line.perOccurrence)) {
        budgetOf.set(occurrenceId, (budgetOf.get(occurrenceId) ?? 0) + amount);
        itemsOf.set(occurrenceId, (itemsOf.get(occurrenceId) ?? 0) + 1);
      }
    }
    const pageSessions: OperationSession[] = pageAll.map(({ o, state, sequenceNo }) => ({
      id: o.id,
      eventId: o.eventId,
      occurrenceDate: o.occurrenceDate,
      startTime: o.startTime,
      endTime: o.endTime,
      status: o.status,
      state,
      note: o.note,
      budget: budgetOf.get(o.id) ?? 0,
      itemCount: itemsOf.get(o.id) ?? 0,
      sequenceNo,
      pendingCancellation: pendingIds.has(o.id),
    }));

    const teamOf = new Map<string, Array<{ userId: string; responsibility: string }>>();
    for (const a of assignments) teamOf.set(a.eventId, [...(teamOf.get(a.eventId) ?? []), { userId: a.userId, responsibility: a.responsibility }]);

    const result: OperationEvent[] = pageEvents.map((e) => {
      const own = pageSessions.filter((s) => s.eventId === e.id);
      const counts = { UPCOMING: 0, ONGOING: 0, COMPLETED: 0, CANCELLED: 0 } as Record<SessionState, number>;
      for (const s of own) counts[s.state]++;
      return {
        id: e.id,
        budgetPlanId: e.budgetPlanId,
        adhocRequestId: e.adhocRequestId,
        clubId: clubIdOf(e),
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
    const matchingIds = new Set(matching.map((m) => m.o.id));
    return { events: result, sessions: pageSessions.filter((s) => matchingIds.has(s.id)), pagination, eventCount: listed.length };
  }
}
