import { EntityManager, In } from 'typeorm';
import { Event } from './entities/event.entity';
import { RecurrenceRule } from '../recurrence-rule/entities/recurrence-rule.entity';
import { RecurrenceException } from '../recurrence-exception/entities/recurrence-exception.entity';
import { AgendaItem } from '../agenda-item/entities/agenda-item.entity';
import { ContributorAssignment } from '../contributor-assignment/entities/contributor-assignment.entity';
import { BudgetPlanVersion } from '../budget-plan-version/entities/budget-plan-version.entity';
import { BudgetPlan } from '../budget-plan/entities/budget-plan.entity';
import { FiscalYear } from '../fiscal-year/entities/fiscal-year.entity';
import { generateSessions } from './recurrence/generate-sessions';
import { agendaFitsSession, findSessionsOutsideFiscalYear } from './recurrence/recurrence-validation';

// Dùng cho BudgetPlanVersionService: chỉ import entity, không inject service/module khác.

type Cloneable = { id: string; createdAt: Date; updatedAt: Date; deletedAt: Date };

/** Bỏ id và các cột của BaseEntity để insert như bản ghi mới. */
function stripBase<T extends Cloneable>(row: T): Omit<T, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'> {
  const { id, createdAt, updatedAt, deletedAt, ...rest } = row;
  return rest;
}

/**
 * Copy event và bảng con của version nguồn sang version đích (giữ eventIdentityId).
 * Chạy trong transaction của người gọi. Trả về map id cũ → mới cho event_item / lựa chọn theo buổi. Vendor thuộc version nên copy riêng (cloneVendors).
 */
export async function cloneEvents(
  sourceVersionId: string,
  targetVersionId: string,
  manager: EntityManager,
): Promise<{ eventIdMap: Map<string, string> }> {
  const eventIdMap = new Map<string, string>();

  const eventRepo = manager.getRepository(Event);
  const sourceEvents = await eventRepo.find({
    where: { budgetPlanVersionId: sourceVersionId },
    order: { sortOrder: 'ASC', createdAt: 'ASC' },
  });
  if (!sourceEvents.length) return { eventIdMap };

  // save() trả mảng cùng thứ tự đầu vào nên map theo chỉ số.
  const newEvents = await eventRepo.save(
    sourceEvents.map((e) =>
      eventRepo.create({
        ...stripBase(e),
        budgetPlanVersionId: targetVersionId,
        eventIdentityId: e.eventIdentityId,
      }),
    ),
  );
  sourceEvents.forEach((e, i) => eventIdMap.set(e.id, newEvents[i].id));

  const sourceEventIds = sourceEvents.map((e) => e.id);

  const rules = await manager.getRepository(RecurrenceRule).findBy({ eventId: In(sourceEventIds) });
  await manager
    .getRepository(RecurrenceRule)
    .save(rules.map((r) => manager.getRepository(RecurrenceRule).create({ ...stripBase(r), eventId: eventIdMap.get(r.eventId)! })));

  const exceptions = await manager.getRepository(RecurrenceException).findBy({ eventId: In(sourceEventIds) });
  await manager.getRepository(RecurrenceException).save(
    exceptions.map((x) =>
      manager.getRepository(RecurrenceException).create({ ...stripBase(x), eventId: eventIdMap.get(x.eventId)! }),
    ),
  );

  const agendaItems = await manager.getRepository(AgendaItem).findBy({ eventId: In(sourceEventIds) });
  await manager.getRepository(AgendaItem).save(
    agendaItems.map((a) =>
      manager.getRepository(AgendaItem).create({ ...stripBase(a), eventId: eventIdMap.get(a.eventId)! }),
    ),
  );

  const contributors = await manager.getRepository(ContributorAssignment).findBy({ eventId: In(sourceEventIds) });
  await manager.getRepository(ContributorAssignment).save(
    contributors.map((c) =>
      manager.getRepository(ContributorAssignment).create({ ...stripBase(c), eventId: eventIdMap.get(c.eventId)! }),
    ),
  );

  return { eventIdMap };
}

export type EventContentError = {
  code:
    | 'EVENT_WITHOUT_SCHEDULE'
    | 'EVENT_WITHOUT_SESSIONS'
    | 'SESSION_OUTSIDE_FISCAL_YEAR'
    | 'ORPHAN_EXCEPTION'
    | 'AGENDA_OUTSIDE_SESSION';
  message: string;
  eventId: string;
  exceptionId?: string;
  agendaItemId?: string;
  originalDates?: string[];
};

/** Kiểm tra phần event / lịch của version trước khi nộp. Trả danh sách lỗi, rỗng là hợp lệ. */
export async function validateEventsContent(
  versionId: string,
  manager: EntityManager,
): Promise<EventContentError[]> {
  const errors: EventContentError[] = [];

  const events = await manager.getRepository(Event).find({
    where: { budgetPlanVersionId: versionId },
    order: { sortOrder: 'ASC', createdAt: 'ASC' },
  });
  if (!events.length) return errors;

  const version = await manager.getRepository(BudgetPlanVersion).findOneByOrFail({ id: versionId });
  const plan = await manager.getRepository(BudgetPlan).findOneByOrFail({ id: version.budgetPlanId });
  const fiscalYear = await manager.getRepository(FiscalYear).findOneByOrFail({ id: plan.fiscalYearId });

  const eventIds = events.map((e) => e.id);
  const rules = await manager.getRepository(RecurrenceRule).findBy({ eventId: In(eventIds) });
  const exceptions = await manager.getRepository(RecurrenceException).findBy({ eventId: In(eventIds) });
  const agendaItems = await manager.getRepository(AgendaItem).findBy({ eventId: In(eventIds) });

  for (const event of events) {
    const rule = rules.find((r) => r.eventId === event.id);
    if (!rule) {
      errors.push({
        code: 'EVENT_WITHOUT_SCHEDULE',
        message: `Event "${event.title}" has no recurrence schedule`,
        eventId: event.id,
      });
      continue;
    }

    const { sessions, orphanExceptionIds } = generateSessions(
      rule,
      exceptions.filter((x) => x.eventId === event.id),
    );

    if (!sessions.length) {
      errors.push({
        code: 'EVENT_WITHOUT_SESSIONS',
        message: `Event "${event.title}" has no sessions left after skipped dates`,
        eventId: event.id,
      });
    }

    const outside = findSessionsOutsideFiscalYear(sessions, fiscalYear);
    if (outside.length) {
      errors.push({
        code: 'SESSION_OUTSIDE_FISCAL_YEAR',
        message: `Event "${event.title}" has sessions outside the fiscal year`,
        eventId: event.id,
        originalDates: outside.map((s) => s.originalDate),
      });
    }

    for (const exceptionId of orphanExceptionIds) {
      errors.push({
        code: 'ORPHAN_EXCEPTION',
        message: `Event "${event.title}" has an exception that matches no date of its schedule`,
        eventId: event.id,
        exceptionId,
      });
    }

    for (const agenda of agendaItems.filter((a) => a.eventId === event.id)) {
      if (!agendaFitsSession(agenda, rule)) {
        errors.push({
          code: 'AGENDA_OUTSIDE_SESSION',
          message: `Agenda item "${agenda.activity}" of event "${event.title}" exceeds the session time window`,
          eventId: event.id,
          agendaItemId: agenda.id,
        });
      }
    }
  }

  return errors;
}
