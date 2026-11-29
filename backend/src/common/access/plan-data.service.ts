import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { BudgetPlan } from 'src/modules/budget-plan/entities/budget-plan.entity';
import { Event } from 'src/modules/event/entities/event.entity';
import { Occurrence } from 'src/modules/occurrence/entities/occurrence.entity';
import { AgendaItem } from 'src/modules/agenda-item/entities/agenda-item.entity';
import { Assignment } from 'src/modules/assignment/entities/assignment.entity';
import { Item } from 'src/modules/item/entities/item.entity';
import { ItemSelection } from 'src/modules/item-selection/entities/item-selection.entity';
import { ItemCategory } from 'src/modules/item-category/entities/item-category.entity';
import { Vendor } from 'src/modules/vendor/entities/vendor.entity';
import { EventVendor } from 'src/modules/event-vendor/entities/event-vendor.entity';
import { AnnualPurchaseItem } from 'src/modules/annual-purchase/entities/annual-purchase-item.entity';
import { AdhocRequest } from 'src/modules/adhoc-request/entities/adhoc-request.entity';
import { PlanBudget, planBudget } from '../budget/budget';

/** What the content belongs to: a budget plan, or an ad-hoc request (events only, no annual purchase). */
export type ContentOwner = { id: string; code: string; clubId: string; fiscalYearId: string; adhoc?: boolean };

/** Everything inside one plan (or ad-hoc request), loaded by id (no joins), for calculations. */
export type PlanContent = {
  plan: ContentOwner;
  vendors: Vendor[];
  categories: ItemCategory[];
  events: Event[];
  occurrences: Occurrence[];
  agendaItems: AgendaItem[];
  assignments: Assignment[];
  eventVendors: EventVendor[];
  items: Item[];
  selections: ItemSelection[];
  annualPurchases: AnnualPurchaseItem[];
};

/** The frozen form stored in review_submission.snapshot. */
export type PlanSnapshot = {
  /** For an ad-hoc request: its id / code, and adhoc = true. */
  plan: { id: string; code: string; clubId: string; fiscalYearId: string; adhoc?: boolean };
  vendors: Vendor[];
  categories: ItemCategory[];
  events: Array<
    Event & {
      occurrences: Occurrence[];
      agendaItems: AgendaItem[];
      assignments: Assignment[];
      /** Vendors chosen for the event (Event Info, section 5). Missing in snapshots taken before it existed. */
      vendorIds?: string[];
      items: Array<Item & { selections: ItemSelection[]; lineTotal: number; sessionCount: number }>;
      total: number;
    }
  >;
  annualPurchases: AnnualPurchaseItem[];
  totals: PlanBudget;
};

@Injectable()
export class PlanDataService {
  constructor(@InjectRepository(BudgetPlan) private readonly planRepository: Repository<BudgetPlan>) {}

  async load(planId: string, manager?: EntityManager): Promise<PlanContent> {
    const m = manager ?? this.planRepository.manager;
    const plan = await m.getRepository(BudgetPlan).findOneByOrFail({ id: planId });
    const [events, annualPurchases] = await Promise.all([
      m.getRepository(Event).find({ where: { budgetPlanId: planId }, order: { startDate: 'ASC', createdAt: 'ASC' } }),
      m.getRepository(AnnualPurchaseItem).find({ where: { budgetPlanId: planId }, order: { createdAt: 'ASC' } }),
    ]);
    return this.loadEvents(m, plan, events, annualPurchases);
  }

  /** The events of an ad-hoc request, in the same shape as a plan (no annual purchase). */
  async loadAdhoc(requestId: string, manager?: EntityManager): Promise<PlanContent> {
    const m = manager ?? this.planRepository.manager;
    const request = await m.getRepository(AdhocRequest).findOneByOrFail({ id: requestId });
    const events = await m.getRepository(Event).find({ where: { adhocRequestId: requestId }, order: { startDate: 'ASC', createdAt: 'ASC' } });
    const owner: ContentOwner = { id: request.id, code: request.code, clubId: request.clubId, fiscalYearId: request.fiscalYearId, adhoc: true };
    return this.loadEvents(m, owner, events, []);
  }

  private async loadEvents(
    m: EntityManager,
    plan: ContentOwner,
    events: Event[],
    annualPurchases: AnnualPurchaseItem[],
  ): Promise<PlanContent> {
    const eventIds = events.map((e) => e.id);
    const [categories, occurrences, agendaItems, assignments, items, eventVendors] = eventIds.length
      ? await Promise.all([
          m.getRepository(ItemCategory).find({ where: { eventId: In(eventIds) }, order: { sortOrder: 'ASC', createdAt: 'ASC' } }),
          m.getRepository(Occurrence).find({ where: { eventId: In(eventIds) }, order: { occurrenceDate: 'ASC' } }),
          m.getRepository(AgendaItem).find({ where: { eventId: In(eventIds) }, order: { sortOrder: 'ASC' } }),
          m.getRepository(Assignment).find({ where: { eventId: In(eventIds) }, order: { createdAt: 'ASC' } }),
          m.getRepository(Item).find({ where: { eventId: In(eventIds) }, order: { createdAt: 'ASC' } }),
          m.getRepository(EventVendor).find({ where: { eventId: In(eventIds) }, order: { createdAt: 'ASC' } }),
        ])
      : [[], [], [], [], [], []];
    const selections = items.length
      ? await m.getRepository(ItemSelection).find({ where: { itemId: In(items.map((i) => i.id)) } })
      : [];
    // The plan carries the vendors its events chose and its items / annual purchases use.
    const vendorIds = [
      ...new Set([...eventVendors, ...items, ...annualPurchases].map((r) => r.vendorId).filter((id): id is string => Boolean(id))),
    ];
    const vendors = vendorIds.length
      ? await m.getRepository(Vendor).find({ where: { id: In(vendorIds) }, withDeleted: true, order: { name: 'ASC' } })
      : [];
    return { plan, vendors, categories, events, occurrences, agendaItems, assignments, eventVendors, items, selections, annualPurchases };
  }

  budget(content: PlanContent): PlanBudget {
    return planBudget(content.events, content.occurrences, content.items, content.selections, content.annualPurchases);
  }

  snapshot(content: PlanContent): PlanSnapshot {
    const totals = this.budget(content);
    const selectionsByItem = groupBy(content.selections, (s) => s.itemId);
    const sessionCount = (itemId: string) => {
      const counted = new Set(
        content.occurrences.filter((o) => ['PLANNED', 'SCHEDULED', 'COMPLETED'].includes(o.status)).map((o) => o.id),
      );
      return (selectionsByItem.get(itemId) ?? []).filter((s) => counted.has(s.occurrenceId)).length;
    };
    return {
      plan: {
        id: content.plan.id,
        code: content.plan.code,
        clubId: content.plan.clubId,
        fiscalYearId: content.plan.fiscalYearId,
        ...(content.plan.adhoc ? { adhoc: true } : {}),
      },
      vendors: content.vendors,
      categories: content.categories,
      events: content.events.map((event) => ({
        ...event,
        occurrences: content.occurrences.filter((o) => o.eventId === event.id),
        agendaItems: content.agendaItems.filter((a) => a.eventId === event.id),
        assignments: content.assignments.filter((a) => a.eventId === event.id),
        vendorIds: content.eventVendors.filter((v) => v.eventId === event.id).map((v) => v.vendorId),
        items: content.items
          .filter((i) => i.eventId === event.id)
          .map((item) => ({
            ...item,
            selections: selectionsByItem.get(item.id) ?? [],
            lineTotal: totals.byItem[item.id] ?? 0,
            sessionCount: sessionCount(item.id),
          })),
        total: totals.byEvent[event.id] ?? 0,
      })),
      annualPurchases: content.annualPurchases,
      totals,
    };
  }
}

/** Vendors of a snapshot event; old snapshots (no vendorIds) fall back to the vendors its items use. */
export function eventVendorIds(event: { vendorIds?: string[]; items: Array<{ vendorId: string | null }> }): string[] {
  return event.vendorIds ?? [...new Set(event.items.map((i) => i.vendorId).filter((id): id is string => Boolean(id)))];
}

function groupBy<T>(rows: T[], key: (row: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const list = map.get(key(row)) ?? [];
    list.push(row);
    map.set(key(row), list);
  }
  return map;
}
