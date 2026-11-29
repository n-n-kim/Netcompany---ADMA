// View model of the Chairman review screens, built from a review submission (its snapshot,
// the review items and the comments) by hooks/useReviewPlans.ts.

/** Decision on one reviewable thing (an event section, a budget item, an annual purchase). */
export type ReviewDecision = 'PENDING' | 'APPROVED' | 'CHANGE_REQUESTED';

/** Where a plan is in the review flow (one plan per club per fiscal year). */
export type PlanQueueStatus =
  | 'NOT_SUBMITTED'
  | 'PENDING_REVIEW'
  | 'IN_REVIEW'
  | 'CHANGES_REQUESTED'
  | 'APPROVED'
  | 'REJECTED';

export interface ReviewComment {
  id: string;
  author: string;
  message: string;
  createdAt: string; // ISO
}

/** A change the Chairman asked for on one field (or the whole object when field is null). */
export interface FieldRequest {
  reviewItemId: string;
  field: string | null;
  comment: string;
}

export interface ReviewClub {
  id: string;
  name: string;
  code: string;
  ownerName: string;
}

// ─── Event ────────────────────────────────────────────────────────────────────

export type EventSectionKey = 'basic' | 'recurrence' | 'agenda' | 'contributors' | 'vendors';

export interface ReviewAgendaRow {
  id: string;
  start: string; // HH:mm
  end: string;
  activity: string;
  description?: string;
  location?: string;
  pic?: string;
}

export interface ReviewContributor {
  id: string;
  name: string;
  role: string;
  responsibility?: string;
}

export interface ReviewBudgetItem {
  id: string;
  code: string;
  title: string;
  description?: string;
  vendor?: string;
  unitPrice: number;
  quantity: number;
  /** Sessions the item is bought in, out of the event's sessions. */
  sessionsIncluded: number;
  dependsOnParticipant?: boolean;
  comments: ReviewComment[];
  decision: ReviewDecision;
  /** Field-level change requests of this review round. */
  requests: FieldRequest[];
  /** Changed since the previous round (resubmission / adjustment). */
  change?: 'ADDED' | 'REMOVED' | 'MODIFIED' | null;
  changedFields?: string[];
}

export interface ReviewFolder {
  id: string;
  name: string;
  items: ReviewBudgetItem[];
}

export interface ReviewEvent {
  id: string;
  code: string;
  title: string;
  description?: string;
  location: string;
  expectedParticipants: number;
  frequencyLabel: string;
  timeSlot: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;
  sessionCount: number;
  /** iCalendar style summary of the rule, shown to the reviewer. */
  rrule: string;
  agenda: ReviewAgendaRow[];
  contributors: ReviewContributor[];
  /** Decision per information section. */
  sections: Record<EventSectionKey, ReviewDecision>;
  folders: ReviewFolder[];
  /** Field-level change requests on the event information. */
  requests: FieldRequest[];
  /** Vendors used by the event's items. */
  vendors: Array<{ id: string; name: string; contactName?: string | null; phone?: string | null; email?: string | null; items: number }>;
  change?: 'ADDED' | 'REMOVED' | 'MODIFIED' | null;
  changedFields?: string[];
}

// ─── Annual purchase ──────────────────────────────────────────────────────────

export interface ReviewAnnualItem {
  id: string;
  code: string;
  name: string;
  description?: string;
  vendor?: string;
  quantity: number;
  unitPrice: number;
  comments: ReviewComment[];
  decision: ReviewDecision;
  requests: FieldRequest[];
  change?: 'ADDED' | 'REMOVED' | 'MODIFIED' | null;
  changedFields?: string[];
}

// ─── Plan ─────────────────────────────────────────────────────────────────────

export interface ReviewPlan {
  id: string;
  code: string; // e.g. BP-2026-014 or AH-2026-GAM-01
  /** Round of an ad-hoc request (events only, no annual purchase) */
  adhoc: boolean;
  club: ReviewClub;
  fiscalYear: number;
  versionNo: number;
  submittedAt: string | null;
  /** Status of the plan before any decision made in this browser session. */
  status: PlanQueueStatus;
  submitType: 'ORIGIN' | 'RESUBMIT' | 'ADDITION';
  clubNote: string | null;
  decisionNote: string | null;
  events: ReviewEvent[];
  annualPurchases: ReviewAnnualItem[];
}
