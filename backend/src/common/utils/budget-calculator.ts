export interface EventItemData {
  id: string;
  breakdownId: string;
  dependsOnParticipant: boolean;
  quantity: number;
  unitPrice: number;
}

export interface PlannedOccurrenceItemData {
  eventItemId: string;
  originalDate: string;
  isIncluded: boolean;
}

export interface EventData {
  id: string;
  expectedParticipants: number;
  items: EventItemData[];
  sessions: { originalDate: string }[];
  plannedOccurrenceItems: PlannedOccurrenceItemData[];
}

export interface AnnualPurchaseItemData {
  id: string;
  quantity: number;
  unitPrice: number;
}

export interface EventBudgetResult {
  eventId: string;
  sessionCount: number;
  eventTotal: number;
  subtotalPerSessionDefault: number;
  sessionTotals: Record<string, number>; // originalDate -> total VND
}

export interface PlanBudgetResult {
  eventTotals: Record<string, EventBudgetResult>;
  totalEventsAmount: number;
  totalAnnualPurchasesAmount: number;
  grandTotal: number;
}

export class BudgetCalculator {
  static calculateEventBudget(event: EventData): EventBudgetResult {
    // 1. Build exclusion map: (originalDate + '::' + eventItemId) -> isIncluded
    const exclusionMap = new Map<string, boolean>();
    for (const poi of event.plannedOccurrenceItems) {
      exclusionMap.set(`${poi.originalDate}::${poi.eventItemId}`, poi.isIncluded);
    }

    // 2. Default line total per session
    let defaultSubtotal = 0;
    for (const item of event.items) {
      const effectiveQty = item.dependsOnParticipant
        ? event.expectedParticipants
        : Number(item.quantity);
      const lineCost = Math.round(effectiveQty * Number(item.unitPrice));
      defaultSubtotal += lineCost;
    }

    // 3. For each session, compute total
    const sessionTotals: Record<string, number> = {};
    let eventTotal = 0;

    for (const sess of event.sessions) {
      let sessTotal = 0;
      for (const item of event.items) {
        const key = `${sess.originalDate}::${item.id}`;
        const isIncluded = exclusionMap.has(key) ? exclusionMap.get(key)! : true;
        if (!isIncluded) continue;

        const effectiveQty = item.dependsOnParticipant
          ? event.expectedParticipants
          : Number(item.quantity);
        const lineCost = Math.round(effectiveQty * Number(item.unitPrice));
        sessTotal += lineCost;
      }
      sessionTotals[sess.originalDate] = sessTotal;
      eventTotal += sessTotal;
    }

    return {
      eventId: event.id,
      sessionCount: event.sessions.length,
      eventTotal,
      subtotalPerSessionDefault: defaultSubtotal,
      sessionTotals,
    };
  }

  static calculatePlanBudget(
    events: EventData[],
    annualItems: AnnualPurchaseItemData[],
  ): PlanBudgetResult {
    const eventTotals: Record<string, EventBudgetResult> = {};
    let totalEventsAmount = 0;

    for (const ev of events) {
      const res = this.calculateEventBudget(ev);
      eventTotals[ev.id] = res;
      totalEventsAmount += res.eventTotal;
    }

    let totalAnnualPurchasesAmount = 0;
    for (const ai of annualItems) {
      totalAnnualPurchasesAmount += Math.round(Number(ai.quantity) * Number(ai.unitPrice));
    }

    const grandTotal = totalEventsAmount + totalAnnualPurchasesAmount;

    return {
      eventTotals,
      totalEventsAmount,
      totalAnnualPurchasesAmount,
      grandTotal,
    };
  }
}

