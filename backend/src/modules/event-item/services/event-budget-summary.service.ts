import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Event } from '../../event/entities/event.entity';
import { EventItem } from '../entities/event-item.entity';
import { PlannedOccurrenceItem } from '../../planned-occurrence-item/entities/planned-occurrence-item.entity';
import { RecurrenceRule } from '../../recurrence-rule/entities/recurrence-rule.entity';
import { RecurrenceException } from '../../recurrence-exception/entities/recurrence-exception.entity';
import { BudgetPlanVersion } from '../../budget-plan-version/entities/budget-plan-version.entity';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { BudgetPlanVersionStatus } from '../../budget-plan-version/enums/budget-plan-version-status.enum';
import { UserPayload } from 'src/common/types/user-payload';
import { isChairmanOrFc, isClubOwner } from 'src/common/utils/role';
import { BudgetCalculator } from 'src/common/utils/budget-calculator';
import { generateSessions } from '../../event/recurrence/generate-sessions';

export type EventBudgetSummary = {
  eventId: string;
  sessionCount: number;
  itemCount: number;
  eventTotal: number;
  /** Tổng các item của một buổi khi chưa bỏ chọn item nào. */
  subtotalPerSessionDefault: number;
  sessions: { originalDate: string; itemCount: number; total: number }[];
  breakdowns: { breakdownId: string; itemCount: number; amount: number }[];
};

@Injectable()
export class EventBudgetSummaryService {
  constructor(
    @InjectRepository(Event) private readonly eventRepository: Repository<Event>,
    @InjectRepository(EventItem) private readonly itemRepository: Repository<EventItem>,
    @InjectRepository(PlannedOccurrenceItem) private readonly occurrenceItemRepository: Repository<PlannedOccurrenceItem>,
    @InjectRepository(RecurrenceRule) private readonly ruleRepository: Repository<RecurrenceRule>,
    @InjectRepository(RecurrenceException) private readonly exceptionRepository: Repository<RecurrenceException>,
    @InjectRepository(BudgetPlanVersion) private readonly versionRepository: Repository<BudgetPlanVersion>,
    @InjectRepository(BudgetPlan) private readonly planRepository: Repository<BudgetPlan>,
  ) {}

  // ─── GET /events/:id/budget-summary ───────────────────────────────────────

  async getSummary(eventId: string, currentUser: UserPayload): Promise<EventBudgetSummary> {
    const event = await this.ensureCanReadEvent(eventId, currentUser);

    const rule = await this.ruleRepository.findOneBy({ eventId });
    const exceptions = rule ? await this.exceptionRepository.findBy({ eventId }) : [];
    const sessions = rule ? generateSessions(rule, exceptions).sessions : [];
    const items = await this.itemRepository.findBy({ eventId });
    const occurrenceItems = await this.occurrenceItemRepository.findBy({ eventId });

    // Chỉ buổi không bị SKIP (đã nằm trong `sessions`) mới được tính tiền.
    const result = BudgetCalculator.calculateEventBudget({
      id: event.id,
      expectedParticipants: event.expectedParticipants,
      items: items.map((i) => ({
        id: i.id,
        breakdownId: i.breakdownId,
        dependsOnParticipant: i.dependsOnParticipant,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
      })),
      sessions: sessions.map((s) => ({ originalDate: s.originalDate })),
      plannedOccurrenceItems: occurrenceItems.map((o) => ({
        eventItemId: o.eventItemId,
        originalDate: o.originalDate,
        isIncluded: o.isIncluded,
      })),
    });

    const excluded = new Set(
      occurrenceItems.filter((o) => !o.isIncluded).map((o) => `${o.originalDate}::${o.eventItemId}`),
    );
    const lineTotal = (i: EventItem) =>
      Math.round((i.dependsOnParticipant ? event.expectedParticipants : Number(i.quantity)) * Number(i.unitPrice));

    // Cộng theo breakdown trên các cặp (buổi, item) được chọn.
    const byBreakdown = new Map<string, { itemCount: number; amount: number }>();
    const sessionRows = sessions.map((s) => {
      const included = items.filter((i) => !excluded.has(`${s.originalDate}::${i.id}`));
      for (const i of included) {
        const row = byBreakdown.get(i.breakdownId) ?? { itemCount: 0, amount: 0 };
        row.itemCount += 1;
        row.amount += lineTotal(i);
        byBreakdown.set(i.breakdownId, row);
      }
      return {
        originalDate: s.originalDate,
        itemCount: included.length,
        total: result.sessionTotals[s.originalDate] ?? 0,
      };
    });

    return {
      eventId,
      sessionCount: result.sessionCount,
      itemCount: items.length,
      eventTotal: result.eventTotal,
      subtotalPerSessionDefault: result.subtotalPerSessionDefault,
      sessions: sessionRows,
      breakdowns: [...byBreakdown.entries()].map(([breakdownId, row]) => ({ breakdownId, ...row })),
    };
  }

  // ─── Kiểm tra quyền đọc (xem mục 2 của task 2) ───────────────────────────

  private async ensureCanReadEvent(eventId: string, user: UserPayload): Promise<Event> {
    const event = await this.eventRepository.findOneBy({ id: eventId });
    if (!event) throw new NotFoundException('Event not found');

    const version = await this.versionRepository.findOneBy({ id: event.budgetPlanVersionId });
    const plan = version && (await this.planRepository.findOneBy({ id: version.budgetPlanId }));
    const isOwner = plan && isClubOwner(user) && user.clubId === plan.clubId;
    const isReviewer = version && isChairmanOrFc(user) && version.status !== BudgetPlanVersionStatus.DRAFT;
    if (!isOwner && !isReviewer) throw new NotFoundException('Event not found');
    return event;
  }
}
