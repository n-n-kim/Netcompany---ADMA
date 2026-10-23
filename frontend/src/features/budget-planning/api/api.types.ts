// Shapes returned by the backend. Foreign keys are plain ids; nothing is embedded.

export interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface Paged<T> {
  items: T[];
  pagination: Pagination;
}

export type VersionStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'CHANGES_REQUESTED'
  | 'APPROVED'
  | 'REJECTED';

export interface BudgetPlanDto {
  id: string;
  clubId: string;
  fiscalYearId: string;
  status: string;
  latestSubmittedVersionId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetPlanVersionDto {
  id: string;
  budgetPlanId: string;
  versionNo: number | null;
  status: VersionStatus;
  parentVersionId: string | null;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EventDto {
  id: string;
  budgetPlanVersionId: string;
  eventIdentityId: string;
  title: string;
  description: string | null;
  avatarUrl: string | null;
  location: string;
  expectedParticipants: number;
  sortOrder: number;
}

export type RecurrenceFrequency = 'ONCE' | 'DAILY' | 'WEEKLY' | 'MONTHLY';

export interface RecurrenceRuleDto {
  id: string;
  eventId: string;
  frequency: RecurrenceFrequency;
  interval: number;
  byWeekday: number[] | null;
  byMonthDay: number[] | null;
  activeFromMonth: number | null;
  activeToMonth: number | null;
  seriesStartDate: string; // YYYY-MM-DD
  seriesEndDate: string;
  sessionStartTime: string; // HH:mm:ss
  sessionDurationMinutes: number;
  timezone: string;
  occurrenceCount: number | null;
  firstOccurrenceAt: string | null;
  lastOccurrenceAt: string | null;
}

/** Fields the client may write on a rule (the three occurrence_* columns are derived by the server). */
export interface RecurrenceRuleInput {
  frequency: RecurrenceFrequency;
  interval?: number;
  byWeekday?: number[] | null;
  byMonthDay?: number[] | null;
  activeFromMonth?: number | null;
  activeToMonth?: number | null;
  seriesStartDate: string;
  seriesEndDate: string;
  sessionStartTime: string;
  sessionDurationMinutes: number;
  timezone?: string;
}

export interface RecurrenceExceptionDto {
  id: string;
  eventId: string;
  originalDate: string;
  type: 'SKIP' | 'RESCHEDULE';
  overrideDate: string | null;
  overrideSessionStartTime: string | null;
  overrideDurationMinutes: number | null;
}

export interface AgendaItemDto {
  id: string;
  eventId: string;
  sortOrder: number;
  startTime: string;
  endTime: string;
  activity: string;
}

export interface VendorDto {
  id: string;
  budgetPlanVersionId: string;
  lineageId: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  sortOrder: number;
}

export interface ContributorAssignmentDto {
  id: string;
  eventId: string;
  userId: string;
  role: string;
  responsibility: string | null;
}

export interface RecurrencePreviewDto {
  sessionCount: number;
  firstStartAt: string | null;
  lastStartAt: string | null;
  totalHours: number;
}

export interface EventSessionDto {
  originalDate: string;
  startAt: string;
  endAt: string;
  status: 'SCHEDULED' | 'RESCHEDULED' | 'SKIPPED';
  exceptionId?: string;
}

export interface ClubMember {
  id: string;
  name: string;
  email: string;
  roleName: string;
  clubId: string | null;
}

export interface AnnualPurchaseDto {
  id: string;
  budgetPlanVersionId: string;
  lineageId: string;
  vendorId: string | null;
  name: string;
  description: string | null;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  sortOrder: number;
}

/** One entry of the 422 body returned by POST /budget-plan-versions/:id/submission. */
export interface SubmitValidationError {
  code: string;
  message: string;
  eventId?: string;
  exceptionId?: string;
  agendaItemId?: string;
  originalDates?: string[];
}

export interface ItemBreakdownDto {
  id: string;
  name: string;
  description: string | null;
  type: 'EVENT' | 'ANNUAL_PURCHASE';
  sortOrder: number;
  isActive: boolean;
}

export interface EventItemDto {
  id: string;
  eventId: string;
  lineageId: string;
  breakdownId: string;
  vendorId: string | null;
  title: string;
  description: string | null;
  dependsOnParticipant: boolean;
  quantity: number;
  unitPrice: number;
  sortOrder: number;
}

/** A row means "this item is NOT bought in that session" (only isIncluded = false is ever stored). */
export interface PlannedOccurrenceItemDto {
  id: string;
  eventId: string;
  eventItemId: string;
  originalDate: string;
  isIncluded: boolean;
}

export interface EventBudgetSummaryDto {
  eventId: string;
  sessionCount: number;
  itemCount: number;
  eventTotal: number;
  subtotalPerSessionDefault: number;
  sessions: { originalDate: string; itemCount: number; total: number }[];
  breakdowns: { breakdownId: string; itemCount: number; amount: number }[];
}
