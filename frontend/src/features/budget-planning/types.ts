// ─── Status enums ─────────────────────────────────────────────────────────────

export type PlanStatus =
  | 'DRAFT'
  | 'ACTIVE'
  | 'PLANNED'
  | 'READY'
  | 'SUBMITTED'
  | 'CHANGES_REQUESTED'
  | 'APPROVED'
  | 'REJECTED';
export type EventFrequency = 'ONCE' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'ANNUAL' | 'CUSTOM';

// ─── Venue ────────────────────────────────────────────────────────────────────

export interface Venue {
  id: string;
  name: string;
  address: string;
  imageUrl?: string;
}

// ─── Event Session (individual occurrence) ────────────────────────────────────

export interface EventSession {
  id: string;
  date: string;        // ISO date
  startTime: string;   // HH:mm
  endTime: string;     // HH:mm
  budget: number;
  items: number;
  status: PlanStatus;
  /** The session was skipped (it costs nothing). */
  skipped?: boolean;
}

// ─── Monthly Group ────────────────────────────────────────────────────────────

export interface MonthGroup {
  month: string;        // e.g. "JANUARY 2026"
  sessionsCount: number;
  label: string;        // e.g. "4 Fixed Sessions"
  monthlyBudget: number;
  sessions: EventSession[];
}

// ─── Event Summary ────────────────────────────────────────────────────────────

export interface FixedActivitySummary {
  type: 'FIXED';
  status: PlanStatus;
  frequency: string;        // e.g. "Every Friday"
  timeRange: string;        // e.g. "21:00 – 02:00"
  budgetPerSession: number;
  annualBudget: number;
  sessionsPerYear: number;
  venue?: Venue;
  /** Expected number of participants of the event. */
  participants?: number;
}

export interface TournamentSummary {
  type: 'TOURNAMENT';
  status: PlanStatus;
  duration: string;
  budgetPerDay: number;
  annualBudget: number;
  categories: number;
  venue?: Venue;
}

export type EventSummary = FixedActivitySummary | TournamentSummary;

// ─── Event ────────────────────────────────────────────────────────────────────

export interface BudgetEvent {
  id: string;
  name: string;
  nameVi?: string;
  category?: string;         // e.g. "Weekly Club Activities"
  frequency: EventFrequency;
  frequencyLabel: string;
  dateStart: string;
  dateEnd: string;
  status: PlanStatus;
  items: number;
  summary?: EventSummary;
  monthGroups: MonthGroup[];
}

// ─── Annual Purchase (top-level unallocated item) ─────────────────────────────

export interface AnnualPurchaseItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  unitPrice: number;
  /** Total = quantity × unitPrice */
  totalPrice: number;
  description?: string;
  /** The vendor picked from the plan's vendor list. */
  vendorId?: string;
  /** Number of sub-items / budget lines linked */
  items?: number;
  status: PlanStatus;
  /** Optional nested breakdown for this purchase */
  breakdown?: BudgetBreakdown;
}

// ─── Budget Breakdown ─────────────────────────────────────────────────────────

export interface BreakdownLineItem {
  id: string;
  /** Sequential display number, e.g. 01, 03, 05 */
  lineNo: number;
  title: string;
  titleVi?: string;
  description?: string;
  /** Vendor name(s) — may list multiple */
  vendors?: string[];
  /** True = unit count scales with number of participants */
  dependOnParticipant: boolean;
  quantity: number;
  unitPrice: number;
  /** Total = quantity × unitPrice */
  total: number;
}

export interface BudgetBreakdown {
  id: string;
  /** Section label, e.g. "VENUE & LOGISTICS" */
  name: string;
  /** Icon name (for display variety) */
  icon?: 'folder' | 'equipment' | 'service' | 'apparel' | 'marketing';
  lineItems: BreakdownLineItem[];
}

// ─── Setup Plan ───────────────────────────────────────────────────────────────

export interface SetupPlan {
  id: string;
  fiscalYear: number;
  status: PlanStatus;
  deadline: string;        // ISO date
  daysRemaining: number;
  events: BudgetEvent[];
  annualPurchases: AnnualPurchaseItem[];
  submittedTo?: string;
  /** Plans can only be submitted once the Chairman has published their fiscal year. */
  fiscalYearStatus?: 'DRAFT' | 'PUBLISHED';
  /** At least one version of the plan has been submitted (so there may be feedback to read). */
  hasSubmittedVersion?: boolean;
}
