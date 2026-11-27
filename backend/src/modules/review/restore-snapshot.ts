import { EntityManager, EntityTarget, In, Not, ObjectLiteral } from 'typeorm';
import type { PlanSnapshot } from 'src/common/access/plan-data.service';
import { ApprovalState } from 'src/common/enums/approval-state.enum';
import { Event } from '../event/entities/event.entity';
import { Occurrence } from '../occurrence/entities/occurrence.entity';
import { AgendaItem } from '../agenda-item/entities/agenda-item.entity';
import { Assignment } from '../assignment/entities/assignment.entity';
import { Item } from '../item/entities/item.entity';
import { ItemSelection } from '../item-selection/entities/item-selection.entity';
import { ItemCategory } from '../item-category/entities/item-category.entity';
import { AnnualPurchaseItem } from '../annual-purchase/entities/annual-purchase-item.entity';
import { EventVendor } from '../event-vendor/entities/event-vendor.entity';
import { eventVendorIds } from 'src/common/access/plan-data.service';

/**
 * Puts the live plan back to a snapshot (an ADDITION was rejected):
 * rows added since are deleted, removed rows come back, edited rows get their old values.
 * Runs inside the caller's transaction.
 */
export async function restoreFromSnapshot(manager: EntityManager, planId: string, snapshot: PlanSnapshot): Promise<void> {
  const events = snapshot.events;
  const items = events.flatMap((e) => e.items);
  const pick = <T extends object>(row: T, drop: string[]) =>
    Object.fromEntries(Object.entries(row).filter(([k]) => !drop.includes(k))) as Partial<T>;

  // 1. Delete what the snapshot does not have (withDeleted: soft-deleted rows count as existing).
  const liveEvents = await manager.getRepository(Event).find({ where: { budgetPlanId: planId }, withDeleted: true });
  const keepEvents = new Set(events.map((e) => e.id));
  const dropEvents = liveEvents.filter((e) => !keepEvents.has(e.id)).map((e) => e.id);
  if (dropEvents.length) await manager.getRepository(Event).delete({ id: In(dropEvents) }); // cascades children

  const liveEventIds = liveEvents.map((e) => e.id).filter((id) => keepEvents.has(id));
  if (liveEventIds.length) {
    const liveItems = await manager.getRepository(Item).find({ where: { eventId: In(liveEventIds) }, withDeleted: true });
    const keepItems = new Set(items.map((i) => i.id));
    const dropItems = liveItems.filter((i) => !keepItems.has(i.id)).map((i) => i.id);
    if (dropItems.length) await manager.getRepository(Item).delete({ id: In(dropItems) });
    // children are replaced as a whole below
    const keepOccurrences = events.flatMap((e) => e.occurrences.map((o) => o.id));
    await manager
      .getRepository(Occurrence)
      .delete(keepOccurrences.length ? { eventId: In(liveEventIds), id: Not(In(keepOccurrences)) } : { eventId: In(liveEventIds) });
    const keepCategories = snapshot.categories.map((c) => c.id);
    await manager
      .getRepository(ItemCategory)
      .delete(keepCategories.length ? { eventId: In(liveEventIds), id: Not(In(keepCategories)) } : { eventId: In(liveEventIds) });
    await manager.getRepository(AgendaItem).delete({ eventId: In(liveEventIds) });
    await manager.getRepository(Assignment).delete({ eventId: In(liveEventIds) });
    await manager.getRepository(EventVendor).delete({ eventId: In(liveEventIds) });
  }
  await deleteMissing(manager, AnnualPurchaseItem, planId, snapshot.annualPurchases.map((a) => a.id));

  // 2. Upsert the snapshot rows (deleted_at comes back as null).
  // Vendors are shared by every plan: a rejected adjustment does not touch them.
  // The baseline is approved: its rows are APPROVED whatever the snapshot (taken before approval) says.
  const approved = { approvalState: ApprovalState.APPROVED };
  await upsert(manager, Event, events.map((e) => ({ ...pick(e, ['occurrences', 'agendaItems', 'assignments', 'vendorIds', 'items', 'total']), ...approved })));
  await upsert(manager, ItemCategory, snapshot.categories); // after events: a category belongs to one
  await upsert(manager, Occurrence, events.flatMap((e) => e.occurrences));
  await upsert(manager, AgendaItem, events.flatMap((e) => e.agendaItems));
  await upsert(manager, Assignment, events.flatMap((e) => e.assignments));
  const eventVendors = events.flatMap((e) => eventVendorIds(e).map((vendorId) => ({ eventId: e.id, vendorId })));
  if (eventVendors.length) await manager.getRepository(EventVendor).insert(eventVendors);
  await upsert(manager, Item, items.map((i) => ({ ...pick(i, ['selections', 'lineTotal', 'sessionCount']), ...approved })));
  if (items.length) await manager.getRepository(ItemSelection).delete({ itemId: In(items.map((i) => i.id)) });
  await upsert(manager, ItemSelection, items.flatMap((i) => i.selections));
  await upsert(manager, AnnualPurchaseItem, snapshot.annualPurchases.map((a) => ({ ...a, ...approved })));
}


async function deleteMissing(
  manager: EntityManager,
  entity: EntityTarget<{ id: string; budgetPlanId: string }>,
  planId: string,
  keep: string[],
): Promise<void> {
  const repo = manager.getRepository(entity);
  const live = await repo.find({ where: { budgetPlanId: planId } as any, withDeleted: true });
  const keepSet = new Set(keep);
  const drop = live.filter((r) => !keepSet.has(r.id)).map((r) => r.id);
  if (drop.length) await repo.delete({ id: In(drop) } as any);
}

async function upsert<T extends ObjectLiteral>(manager: EntityManager, entity: EntityTarget<T>, rows: object[]): Promise<void> {
  if (!rows.length) return;
  const clean = rows.map((row) => ({ ...(row as Record<string, unknown>), deletedAt: null }));
  // INSERT ... ON CONFLICT (id) DO UPDATE: soft-deleted rows are invisible to save(), upsert sees them.
  const repo = manager.getRepository(entity);
  const hasDeletedAt = repo.metadata.columns.some((c) => c.propertyName === 'deletedAt');
  await repo.upsert(
    (hasDeletedAt ? clean : rows) as any,
    { conflictPaths: ['id'], skipUpdateIfNoValuesChanged: false },
  );
}
