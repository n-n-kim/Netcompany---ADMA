import { Controller, Get, Injectable, Module, Query } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { FindOptionsWhere, ILike, In, Not, Repository } from 'typeorm';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { UserPayload } from 'src/common/types/user-payload';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { isChairmanOrFc, isInClub } from 'src/common/utils/role';
import { ApprovalState } from 'src/common/enums/approval-state.enum';
import { itemBudgets } from 'src/common/budget/budget';
import { BudgetPlan } from '../budget-plan/entities/budget-plan.entity';
import { BudgetPlanStatus } from '../budget-plan/enums/budget-plan-status.enum';
import { Club } from '../club/entities/club.entity';
import { Event } from '../event/entities/event.entity';
import { Occurrence } from '../occurrence/entities/occurrence.entity';
import { OccurrenceStatus } from '../occurrence/enums/occurrence.enum';
import { Item } from '../item/entities/item.entity';
import { ItemSelection } from '../item-selection/entities/item-selection.entity';
import { Assignment } from '../assignment/entities/assignment.entity';
import { CancellationRequest, CancellationStatus } from '../session-workspace/session-workspace.entities';

/**
 * Event operation board: the events of approved plans with their sessions, for the Events list.
 * A computed endpoint (rule 1 of AGENTS.md): it joins plan, event, occurrence and budget, so it
 * returns plain objects; related rows are referenced by id only (clubId, budgetPlanId).
 */

/** Status of a session as the operation sees it (EXCLUDED dates are not sessions). */
export enum SessionState {
  /** PLANNED / SCHEDULED, today or later */
  UPCOMING = 'UPCOMING',
  /** PLANNED / SCHEDULED, date passed and nobody closed it */
  OVERDUE = 'OVERDUE',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

const stateList = z
  .string()
  .transform((s) => s.split(',').map((x) => x.trim()).filter(Boolean))
  .pipe(z.array(z.enum(SessionState)).min(1));

const eventOperationQuerySchema = z.object({
  fiscalYearId: z.uuid().optional(),
  /** Chairman / FC only; club members always see their own club. */
  clubId: uuidList.optional(),
  state: stateList.optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  /** Event title or club name, case-insensitive. */
  search: z.string().trim().max(100).optional(),
  /** One session only (the session page); counts still cover the whole event. */
  occurrenceId: z.uuid().optional(),
});
type EventOperationQuery = z.infer<typeof eventOperationQuerySchema>;
class EventOperationQueryDto extends createZodDto(eventOperationQuerySchema) {}

/** Plans whose events are run: the year started (OPERATING) or ended (CLOSED). */
const OPERABLE = [BudgetPlanStatus.OPERATING, BudgetPlanStatus.CLOSED];
/** Only dates that were scheduled for the operation (PLANNED / EXCLUDED belong to planning). */
const SCHEDULED_STATUSES = [OccurrenceStatus.SCHEDULED, OccurrenceStatus.COMPLETED, OccurrenceStatus.CANCELLED];

const todayIso = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());

export function sessionState(status: string, date: string, today: string): SessionState | null {
  if (status === OccurrenceStatus.COMPLETED) return SessionState.COMPLETED;
  if (status === OccurrenceStatus.CANCELLED) return SessionState.CANCELLED;
  if (status === OccurrenceStatus.SCHEDULED) {
    return date < today ? SessionState.OVERDUE : SessionState.UPCOMING;
  }
  return null; // PLANNED / EXCLUDED: not part of the operation
}

export type OperationSession = {
  id: string;
  eventId: string;
  occurrenceDate: string;
  startTime: string | null;
  endTime: string | null;
  status: string;
  state: SessionState;
  note: string | null;
  budget: number;
  itemCount: number;
  /** 1-based position among the scheduled sessions of its event */
  sequenceNo: number;
  /** The club asked to cancel it and the board has not decided yet */
  pendingCancellation: boolean;
};

export type OperationEvent = {
  id: string;
  budgetPlanId: string;
  clubId: string;
  title: string;
  location: string | null;
  frequency: string;
  recurrenceRule: Event['recurrenceRule'];
  expectedParticipants: number;
  startDate: string;
  endDate: string;
  startTime: string | null;
  endTime: string | null;
  /** Budget of every session still held (whatever the filters) */
  budget: number;
  assigneeCount: number;
  /** People on the event (ids only: names come from GET /users) */
  team: Array<{ userId: string; responsibility: string }>;
  /** Date of the first session still to come (whatever the filters) */
  nextSessionDate: string | null;
  /** Counts over every session of the event (whatever the filters) */
  counts: Record<SessionState, number>;
};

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

    const today = todayIso();
    const seq = new Map<string, number>();
    const all: OperationSession[] = occurrences.map((o) => ({
      id: o.id,
      eventId: o.eventId,
      occurrenceDate: o.occurrenceDate,
      startTime: o.startTime,
      endTime: o.endTime,
      status: o.status,
      state: sessionState(o.status, o.occurrenceDate, today)!,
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
        const counts = { UPCOMING: 0, OVERDUE: 0, COMPLETED: 0, CANCELLED: 0 } as Record<SessionState, number>;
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
          nextSessionDate: own.find((s) => s.state === SessionState.UPCOMING)?.occurrenceDate ?? null,
          counts,
        };
      });
    return { events: result, sessions: sessions.filter((s) => result.some((e) => e.id === s.eventId)) };
  }
}

@Controller('event-operations')
export class EventOperationController {
  constructor(private readonly service: EventOperationService) {}

  @Get()
  async board(@Query() query: EventOperationQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Get event operations successfully', data: await this.service.board(query, user) };
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([BudgetPlan, Club, Event, Occurrence, Item, ItemSelection, Assignment, CancellationRequest])],
  controllers: [EventOperationController],
  providers: [EventOperationService],
})
export class EventOperationModule {}
