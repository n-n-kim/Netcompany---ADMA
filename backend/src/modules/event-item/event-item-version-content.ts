import { EntityManager, In } from 'typeorm';
import { Event } from '../event/entities/event.entity';
import { EventItem } from './entities/event-item.entity';
import { PlannedOccurrenceItem } from '../planned-occurrence-item/entities/planned-occurrence-item.entity';
import { RecurrenceRule } from '../recurrence-rule/entities/recurrence-rule.entity';
import { generateRuleDates } from '../event/recurrence/generate-sessions';

// Dùng cho BudgetPlanVersionService: chỉ import entity, không inject service/module khác.

/**
 * Copy event_item và planned_occurrence_item sang các event đã được copy (task 2: cloneEvents).
 * Giữ lineage_id; đổi event_id, vendor_id, event_item_id theo map. Trả map item cũ → mới.
 */
export async function cloneEventItems(
  eventIdMap: Map<string, string>,
  vendorIdMap: Map<string, string>,
  manager: EntityManager,
): Promise<Map<string, string>> {
  const itemIdMap = new Map<string, string>();
  if (!eventIdMap.size) return itemIdMap;
  const sourceEventIds = [...eventIdMap.keys()];

  const itemRepo = manager.getRepository(EventItem);
  const items = await itemRepo.find({
    where: { eventId: In(sourceEventIds) },
    order: { sortOrder: 'ASC', createdAt: 'ASC' },
  });
  if (!items.length) return itemIdMap;

  // save() trả mảng cùng thứ tự đầu vào nên map theo chỉ số.
  const newItems = await itemRepo.save(
    items.map((item) => {
      const { id, createdAt, updatedAt, deletedAt, ...rest } = item;
      return itemRepo.create({
        ...rest,
        eventId: eventIdMap.get(item.eventId)!,
        vendorId: item.vendorId ? vendorIdMap.get(item.vendorId) ?? null : null,
      });
    }),
  );
  items.forEach((item, i) => itemIdMap.set(item.id, newItems[i].id));

  const occurrenceRepo = manager.getRepository(PlannedOccurrenceItem);
  const occurrences = await occurrenceRepo.findBy({ eventId: In(sourceEventIds) });
  await occurrenceRepo.save(
    occurrences.map((o) => {
      const { id, createdAt, updatedAt, deletedAt, ...rest } = o;
      return occurrenceRepo.create({
        ...rest,
        eventId: eventIdMap.get(o.eventId)!,
        eventItemId: itemIdMap.get(o.eventItemId)!,
      });
    }),
  );

  return itemIdMap;
}

export type ItemContentError = {
  code: 'EVENT_WITHOUT_ITEMS' | 'ORPHAN_ITEM_SELECTION';
  message: string;
  eventId: string;
  plannedOccurrenceItemId?: string;
};

/** Kiểm tra phần ngân sách của event trước khi nộp. Trả danh sách lỗi, rỗng là hợp lệ. */
export async function validateEventItemsContent(
  versionId: string,
  manager: EntityManager,
): Promise<ItemContentError[]> {
  const errors: ItemContentError[] = [];

  const events = await manager.getRepository(Event).find({
    where: { budgetPlanVersionId: versionId },
    order: { sortOrder: 'ASC', createdAt: 'ASC' },
  });
  if (!events.length) return errors;

  const eventIds = events.map((e) => e.id);
  const items = await manager.getRepository(EventItem).findBy({ eventId: In(eventIds) });
  const occurrences = await manager.getRepository(PlannedOccurrenceItem).findBy({ eventId: In(eventIds) });
  const rules = await manager.getRepository(RecurrenceRule).findBy({ eventId: In(eventIds) });

  for (const event of events) {
    if (!items.some((i) => i.eventId === event.id)) {
      errors.push({
        code: 'EVENT_WITHOUT_ITEMS',
        message: `Event "${event.title}" has no budget items`,
        eventId: event.id,
      });
    }

    // Lựa chọn theo buổi mồ côi: ngày không còn do rule sinh ra (rule đã đổi sau khi chọn).
    const rule = rules.find((r) => r.eventId === event.id);
    const ruleDates = new Set(rule ? generateRuleDates(rule) : []);
    for (const o of occurrences.filter((x) => x.eventId === event.id)) {
      if (!ruleDates.has(o.originalDate)) {
        errors.push({
          code: 'ORPHAN_ITEM_SELECTION',
          message: `Event "${event.title}" has an item selection for ${o.originalDate}, which is no longer a session`,
          eventId: event.id,
          plannedOccurrenceItemId: o.id,
        });
      }
    }
  }

  return errors;
}
