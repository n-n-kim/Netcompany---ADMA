/**
 * Entities of the planning / review API (backend entities, ids only for foreign keys).
 * Shared by the budget-planning, budget-review and fiscal-year features.
 * numeric columns come back as numbers (backend numericTransformer); dates are 'YYYY-MM-DD',
 * times 'HH:mm:ss', timestamps ISO strings.
 */

export interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export type RoleName = 'SYSTEM_ADMIN' | 'CHAIRMAN' | 'FINANCIAL_CONTROLLER' | 'CLUB_OWNER' | 'CONTRIBUTOR';

export type FiscalYearStatus = 'DRAFT' | 'PLANNING' | 'OPERATING' | 'CLOSED';
export interface FiscalYear {
  id: string;
  year: number;
  status: FiscalYearStatus;
  targetBudgetPool: number;
  planningOpenDate: string;
  planningDeadlineDate: string;
  publishedAt: string | null;
  publishedById: string | null;
  createdAt: string;
  updatedAt: string;
}

export type BudgetPlanStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'CHANGES_REQUESTED'
  | 'APPROVED'
  | 'REJECTED'
  | 'OPERATING'
  | 'CLOSED';
export interface BudgetPlan {
  id: string;
  code: string;
  clubId: string;
  fiscalYearId: string;
  status: BudgetPlanStatus;
  hasPendingAdjustment: boolean;
  latestSubmissionId: string | null;
  approvedSubmissionId: string | null;
  approvedTotal: number | null;
  createdAt: string;
  updatedAt: string;
}

export type ApprovalState = 'DRAFT' | 'APPROVED' | 'MODIFIED';
export type EventFrequency = 'ONCE' | 'WEEKLY' | 'MONTHLY';
export type MonthlyMode = 'DAY_OF_MONTH' | 'NTH_WEEKDAY';

export interface RecurrenceRule {
  interval: number;
  byWeekdays?: number[] | null;
  monthlyMode?: MonthlyMode | null;
  byMonthDay?: number | null;
  bySetPos?: number | null;
  byWeekday?: number | null;
}

export interface PlanEvent {
  id: string;
  /** null for an event of an ad-hoc request */
  budgetPlanId: string | null;
  adhocRequestId?: string | null;
  title: string;
  description: string | null;
  location: string | null;
  expectedParticipants: number;
  frequency: EventFrequency;
  recurrenceRule: RecurrenceRule | null;
  startDate: string;
  endDate: string;
  startTime: string | null;
  endTime: string | null;
  timezone: string;
  approvalState: ApprovalState;
  createdById: string | null;
  createdAt: string;
  updatedAt: string;
}

export type OccurrenceSource = 'RULE' | 'MANUAL';
export type OccurrenceStatus = 'PLANNED' | 'EXCLUDED' | 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';
export interface Occurrence {
  id: string;
  eventId: string;
  occurrenceDate: string;
  startTime: string | null;
  endTime: string | null;
  source: OccurrenceSource;
  status: OccurrenceStatus;
  note: string | null;
}

export interface AgendaItem {
  id: string;
  eventId: string;
  sortOrder: number;
  startTime: string | null;
  endTime: string | null;
  title: string;
  description: string | null;
}

export interface Assignment {
  id: string;
  eventId: string;
  userId: string;
  responsibility: string;
}

/** A vendor chosen for an event (Event Info, section 5); the event's items pick their vendor among these. */
export interface EventVendor {
  id: string;
  eventId: string;
  vendorId: string;
}

/** Vendor of one club (clubId), or shared by every club when the board added it (clubId null). */
export interface Vendor {
  id: string;
  name: string;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  note: string | null;
  /** owner club: only its members see and change it; null = shared, managed by the board */
  clubId: string | null;
  createdById: string | null;
}

export interface ItemCategory {
  id: string;
  eventId: string;
  name: string;
  sortOrder: number;
}

export type QuantityMode = 'FIXED' | 'PER_PARTICIPANT';
export interface Item {
  id: string;
  eventId: string;
  categoryId: string;
  vendorId: string | null;
  code: string | null;
  name: string;
  description: string | null;
  unit: string | null;
  unitPrice: number;
  quantityMode: QuantityMode;
  quantity: number;
  approvalState: ApprovalState;
}

export interface ItemSelection {
  id: string;
  itemId: string;
  occurrenceId: string;
  quantityOverride: number | null;
}

export interface AnnualPurchaseItem {
  id: string;
  budgetPlanId: string;
  vendorId: string | null;
  code: string | null;
  name: string;
  description: string | null;
  unit: string | null;
  unitPrice: number;
  quantity: number;
  expectedMonth: number | null;
  approvalState: ApprovalState;
}

export interface ClubMember {
  id: string;
  name: string;
  email: string;
  roleName: RoleName;
  clubId: string | null;
}

export interface Club {
  id: string;
  name: string;
  status: 'ACTIVE' | 'INACTIVE';
}

// ─── Review ──────────────────────────────────────────────────────────────────

export type SubmitType = 'ORIGIN' | 'RESUBMIT' | 'ADDITION';
export type SubmissionStatus = 'PENDING' | 'IN_REVIEW' | 'APPROVED' | 'CHANGES_REQUESTED' | 'REJECTED' | 'WITHDRAWN';
export type ReviewDecision = 'PENDING' | 'APPROVED' | 'CHANGE_REQUESTED' | 'REJECTED';
export type ReviewTargetType = 'PLAN' | 'EVENT' | 'OCCURRENCE' | 'AGENDA_ITEM' | 'ASSIGNMENT' | 'ITEM' | 'ANNUAL_PURCHASE_ITEM' | 'VENDOR';

export interface PlanBudget {
  eventsTotal: number;
  annualTotal: number;
  grandTotal: number;
  byEvent: Record<string, number>;
  byCategory: Record<string, number>;
  byItem: Record<string, number>;
}

export type SnapshotItem = Item & { selections: ItemSelection[]; lineTotal: number; sessionCount: number };
export type SnapshotEvent = PlanEvent & {
  occurrences: Occurrence[];
  agendaItems: AgendaItem[];
  assignments: Assignment[];
  /** Vendors chosen for the event (section 5). Missing in snapshots taken before it existed. */
  vendorIds?: string[];
  items: SnapshotItem[];
  total: number;
};

/** Vendors of a snapshot event; old snapshots fall back to the vendors its items use. */
export function snapshotEventVendorIds(e: { vendorIds?: string[]; items: Array<{ vendorId: string | null }> }): string[] {
  return e.vendorIds ?? [...new Set(e.items.map((i) => i.vendorId).filter((v): v is string => Boolean(v)))];
}
export interface PlanSnapshot {
  /** adhoc: round of an ad-hoc request (id / code are the request's) */
  plan: { id: string; code: string; clubId: string; fiscalYearId: string; adhoc?: boolean };
  vendors: Vendor[];
  categories: ItemCategory[];
  events: SnapshotEvent[];
  annualPurchases: AnnualPurchaseItem[];
  totals: PlanBudget;
}

export interface ReviewSubmission {
  id: string;
  /** round of a plan, or (null) of an ad-hoc request */
  budgetPlanId: string | null;
  adhocRequestId?: string | null;
  sequenceNo: number;
  submitType: SubmitType;
  status: SubmissionStatus;
  baseSubmissionId: string | null;
  /** absent in lists */
  snapshot?: PlanSnapshot;
  snapshotTotal: number;
  deltaTotal: number | null;
  clubNote: string | null;
  submittedById: string;
  submittedAt: string;
  reviewedById: string | null;
  reviewedAt: string | null;
  decisionNote: string | null;
}

export interface ReviewItem {
  id: string;
  submissionId: string;
  targetType: ReviewTargetType;
  targetId: string;
  fieldName: string | null;
  decision: ReviewDecision;
  comment: string | null;
  carriedFromId: string | null;
  resolvedInSubmissionId: string | null;
  decidedById: string | null;
  decidedAt: string | null;
  /** the club marked the request as fixed on its side */
  clubResolvedAt: string | null;
  clubResolvedById: string | null;
  createdAt: string;
}

export interface ReviewComment {
  id: string;
  submissionId: string;
  reviewItemId: string | null;
  /** the earlier message of the same thread this one answers */
  replyToId: string | null;
  authorId: string;
  body: string;
  createdAt: string;
}

export type ChangeKind = 'ADDED' | 'REMOVED' | 'MODIFIED';
export interface SnapshotChange {
  targetType: 'EVENT' | 'ITEM' | 'ANNUAL_PURCHASE_ITEM' | 'VENDOR';
  targetId: string;
  eventId: string | null;
  label: string;
  change: ChangeKind;
  fields: string[];
}

export interface ReviewTarget {
  targetType: 'EVENT' | 'ITEM' | 'ANNUAL_PURCHASE_ITEM';
  targetId: string;
  eventId: string | null;
  label: string;
  change: ChangeKind | null;
  changedFields: string[];
  decision: ReviewDecision;
  carried: boolean;
  requestedFields: string[];
}

export interface ReviewProgress {
  total: number;
  decided: number;
  approved: number;
  changeRequested: number;
  rejected: number;
  pending: number;
}

export interface ReviewState {
  submissionId: string;
  baseSubmissionId: string | null;
  changes: SnapshotChange[];
  targets: ReviewTarget[];
  progress: ReviewProgress;
}

export interface ValidationIssue {
  targetType: 'PLAN' | 'EVENT' | 'ITEM';
  targetId: string;
  message: string;
}

/** Fields the Chairman can request a change on (hover menu). Must match the backend REVIEWABLE_FIELDS. */
export const REVIEWABLE_FIELDS = {
  EVENT: ['title', 'description', 'location', 'expectedParticipants', 'schedule', 'startDate', 'endDate', 'startTime', 'agendaItems', 'assignments'],
  ITEM: ['name', 'description', 'categoryId', 'vendorId', 'unitPrice', 'quantityMode', 'quantity', 'selections'],
  ANNUAL_PURCHASE_ITEM: ['name', 'description', 'vendorId', 'unitPrice', 'quantity', 'expectedMonth'],
} as const;

/** A request on one record of an event: agendaItems:<id>, assignments:<id>, vendors:<id>. */
export const recordFieldOf = (field: string | null) => {
  const m = field ? /^(agendaItems|assignments|vendors):(.+)$/.exec(field) : null;
  return m ? { kind: m[1] as 'agendaItems' | 'assignments' | 'vendors', id: m[2] } : null;
};

/** The field (or the record kind of a record field) a request is about: 'agendaItems:abc' -> 'agendaItems'. */
export const fieldGroupOf = (field: string | null) => recordFieldOf(field)?.kind ?? field;

export const FIELD_LABELS: Record<string, string> = {
  vendors: 'Vendor',
  title: 'Title',
  description: 'Description',
  location: 'Location',
  expectedParticipants: 'Participants',
  schedule: 'Recurrence rule',
  startTime: 'Time',
  agendaItems: 'Agenda',
  assignments: 'Contributors',
  name: 'Name',
  categoryId: 'Category',
  vendorId: 'Vendor',
  unitPrice: 'Unit price',
  quantity: 'Quantity',
  selections: 'Sessions used',
  expectedMonth: 'Expected month',
  occurrences: 'Dates',
  frequency: 'Frequency',
  recurrenceRule: 'Recurrence rule',
  startDate: 'Start date',
  endDate: 'End date',
  endTime: 'End time',
  timezone: 'Timezone',
  code: 'Code',
  unit: 'Unit',
  quantityMode: 'Quantity type',
  contactName: 'Contact',
  phone: 'Phone',
  email: 'Email',
  note: 'Note',
};
