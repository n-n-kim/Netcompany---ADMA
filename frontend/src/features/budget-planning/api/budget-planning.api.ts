import { http } from '@/lib/axios';

export interface BudgetPlanListItem {
  id: string;
  clubId: string;
  clubName?: string;
  fiscalYearId: string;
  fiscalYear?: number;
  ownerId?: string | null;
  status: string;
  latestSubmittedVersionId?: string | null;
  approvedVersionId?: string | null;
  draftVersionId?: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetPlanDetail {
  id: string;
  clubId: string;
  clubName?: string;
  fiscalYearId: string;
  fiscalYear?: number;
  ownerId?: string | null;
  status: string;
  latestSubmittedVersionId?: string | null;
  approvedVersionId?: string | null;
  draftVersionId?: string | null;
  submissionDeadlineDate?: string | null;
  daysRemaining?: number | null;
  targetBudgetPool?: number | null;
}

export interface EventSessionComputed {
  originalDate: string;
  startAt: string;
  endAt: string;
  status: 'SCHEDULED' | 'SKIPPED' | 'RESCHEDULED';
  itemCount: number;
  total: number;
}

export interface VersionDetailEvent {
  id: string;
  eventIdentityId: string;
  title: string;
  description?: string | null;
  avatarUrl?: string | null;
  location: string;
  expectedParticipants: number;
  sortOrder: number;
  frequency?: string;
  interval?: number;
  byWeekday?: number[];
  seriesStartDate?: string;
  seriesEndDate?: string;
  sessionStartTime?: string;
  sessionDurationMinutes?: number;
  sessionCount: number;
  itemCount: number;
  eventTotal: number;
  firstOccurrenceAt?: string | null;
  lastOccurrenceAt?: string | null;
}

export interface VersionDetailAnnualPurchase {
  id: string;
  lineageId: string;
  name: string;
  description?: string | null;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  sortOrder: number;
}

export interface BudgetPlanVersionDetail {
  id: string;
  budgetPlanId: string;
  versionNo?: number | null;
  status: string;
  parentVersionId?: string | null;
  submissionReason?: string | null;
  changeSummary?: string | null;
  submittedBy?: string | null;
  submitterName?: string | null;
  submittedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  events: VersionDetailEvent[];
  annualPurchases: VersionDetailAnnualPurchase[];
  grandTotal: number;
}

export interface ItemBreakdownItem {
  id: string;
  name: string;
  description?: string;
  type: 'EVENT' | 'ANNUAL_PURCHASE';
  sortOrder: number;
  isActive: boolean;
}

export interface ClubMember {
  id: string;
  name: string;
  email: string;
  roleName: string;
}

export interface RecurrencePreviewResult {
  sessionCount: number;
  totalHours: number;
  firstStartAt: string | null;
  lastStartAt: string | null;
  sessions: Array<{
    originalDate: string;
    startAt: string;
    endAt: string;
    isRescheduled: boolean;
  }>;
}

export interface EventItemDetail {
  id: string;
  lineageId: string;
  breakdownId: string;
  vendorId?: string | null;
  vendorName?: string | null;
  title: string;
  description?: string | null;
  dependsOnParticipant: boolean;
  quantity: number;
  unitPrice: number;
  lineTotalPerSession: number;
  sortOrder: number;
}

export interface EventBreakdownGroup {
  breakdownId: string;
  breakdownName: string;
  sortOrder: number;
  subtotalPerSession: number;
  items: EventItemDetail[];
}

export interface EventItemsResponse {
  eventId: string;
  sessionCount: number;
  eventTotal: number;
  breakdowns: EventBreakdownGroup[];
}

// ─── API Functions ────────────────────────────────────────────────────────────

export async function getBudgetPlansApi(params?: {
  fiscalYearId?: string;
  clubId?: string;
  status?: string;
}): Promise<BudgetPlanListItem[]> {
  const { data } = await http.get('/budget-plans', { params });
  return data?.data?.budgetPlans || [];
}

export async function getBudgetPlanDetailApi(planId: string): Promise<BudgetPlanDetail> {
  const { data } = await http.get(`/budget-plans/${planId}`);
  return data?.data?.budgetPlan;
}

export async function getVersionDetailApi(versionId: string): Promise<BudgetPlanVersionDetail> {
  const { data } = await http.get(`/budget-plan-versions/${versionId}`);
  return data?.data?.version;
}

export async function submitVersionApi(
  versionId: string,
  body?: { submissionReason?: string; changeSummary?: string },
): Promise<any> {
  const { data } = await http.post(`/budget-plan-versions/${versionId}/submission`, body || {});
  return data?.data?.version;
}

export async function getVersionValidationApi(versionId: string): Promise<{ valid: boolean; errors: string[] }> {
  const { data } = await http.get(`/budget-plan-versions/${versionId}/validation`);
  return data?.data?.validation;
}

export async function getItemBreakdownsApi(type?: 'EVENT' | 'ANNUAL_PURCHASE'): Promise<ItemBreakdownItem[]> {
  const { data } = await http.get('/item-breakdowns', { params: { type } });
  return data?.data?.breakdowns || [];
}

export async function getClubMembersApi(clubId: string): Promise<ClubMember[]> {
  const { data } = await http.get(`/clubs/${clubId}/members`);
  return data?.data?.members || [];
}

export async function previewRecurrenceApi(body: {
  fiscalYearId: string;
  recurrenceRule: any;
}): Promise<RecurrencePreviewResult> {
  const { data } = await http.post('/recurrence-previews', body);
  return data?.data?.preview;
}

export async function createEventApi(versionId: string, body: any): Promise<any> {
  const { data } = await http.post(`/budget-plan-versions/${versionId}/events`, body);
  return data?.data?.event;
}

export async function updateEventApi(eventId: string, body: any): Promise<any> {
  const { data } = await http.put(`/events/${eventId}`, body);
  return data?.data?.event;
}

export async function getEventDetailApi(eventId: string): Promise<any> {
  const { data } = await http.get(`/events/${eventId}`);
  return data?.data?.event;
}

export async function getEventSessionsApi(
  eventId: string,
  params?: { from?: string; to?: string },
): Promise<EventSessionComputed[]> {
  const { data } = await http.get(`/events/${eventId}/sessions`, { params });
  return data?.data?.sessions || [];
}

export async function getEventItemsApi(eventId: string): Promise<EventItemsResponse> {
  const { data } = await http.get(`/events/${eventId}/items`);
  return data?.data;
}

export async function updateEventItemsApi(
  eventId: string,
  body: { items: any[] },
): Promise<EventItemsResponse> {
  const { data } = await http.put(`/events/${eventId}/items`, body);
  return data?.data;
}

export async function updateItemSelectionsApi(
  eventId: string,
  originalDate: string,
  body: { items: Array<{ eventItemId: string; isIncluded: boolean }> },
): Promise<any> {
  const { data } = await http.put(
    `/events/${eventId}/sessions/${originalDate}/item-selections`,
    body,
  );
  return data?.data;
}

export async function getAnnualPurchasesApi(versionId: string): Promise<{ items: VersionDetailAnnualPurchase[]; total: number }> {
  const { data } = await http.get(`/budget-plan-versions/${versionId}/annual-purchase-items`);
  return data?.data;
}

export async function createAnnualPurchaseApi(versionId: string, body: any): Promise<any> {
  const { data } = await http.post(`/budget-plan-versions/${versionId}/annual-purchase-items`, body);
  return data?.data?.item;
}

export async function deleteAnnualPurchaseApi(itemId: string): Promise<void> {
  await http.delete(`/annual-purchase-items/${itemId}`);
}
