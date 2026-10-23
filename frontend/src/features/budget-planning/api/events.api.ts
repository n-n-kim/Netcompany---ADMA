import { http } from '@/lib/axios';
import type {
  AgendaItemDto,
  ClubMember,
  ContributorAssignmentDto,
  EventDto,
  EventSessionDto,
  Paged,
  Pagination,
  RecurrenceExceptionDto,
  RecurrencePreviewDto,
  RecurrenceRuleDto,
  RecurrenceRuleInput,
} from './api.types';

interface ListBody<K extends string, T> {
  data: { [P in K]: T[] } & { pagination: Pagination };
}

const MAX_LIMIT = 200;

/** Child lists accept `eventId=a,b,c` (max 200 ids) and are paginated like every list. */
const csv = (ids: string[]) => ids.join(',');

// ─── Events ───────────────────────────────────────────────────────────────────

export interface CreateEventInput {
  budgetPlanVersionId: string;
  title: string;
  description?: string | null;
  avatarUrl?: string | null;
  location: string;
  expectedParticipants: number;
  sortOrder?: number;
}

export type UpdateEventInput = Partial<Omit<CreateEventInput, 'budgetPlanVersionId'>>;

export const EVENTS_PAGE_SIZE = 10;

export async function getEventsApi(
  versionId: string,
  { page = 1, limit = EVENTS_PAGE_SIZE }: { page?: number; limit?: number } = {},
): Promise<Paged<EventDto>> {
  const { data } = await http.get<ListBody<'events', EventDto>>('/events', {
    params: { budgetPlanVersionId: versionId, page, limit },
  });
  return { items: data.data.events, pagination: data.data.pagination };
}

export async function getEventApi(eventId: string): Promise<EventDto> {
  const { data } = await http.get<{ data: { event: EventDto } }>(`/events/${eventId}`);
  return data.data.event;
}

export async function createEventApi(body: CreateEventInput): Promise<EventDto> {
  const { data } = await http.post<{ data: { event: EventDto } }>('/events', body);
  return data.data.event;
}

export async function updateEventApi(eventId: string, body: UpdateEventInput): Promise<EventDto> {
  const { data } = await http.patch<{ data: { event: EventDto } }>(`/events/${eventId}`, body);
  return data.data.event;
}

export async function deleteEventApi(eventId: string): Promise<void> {
  await http.delete(`/events/${eventId}`);
}

export async function getEventSessionsApi(
  eventId: string,
  params?: { from?: string; to?: string },
): Promise<EventSessionDto[]> {
  const { data } = await http.get<{ data: { sessions: EventSessionDto[] } }>(
    `/events/${eventId}/sessions`,
    { params },
  );
  return data.data.sessions;
}

// ─── Recurrence rules (one per event) ─────────────────────────────────────────

export async function getRecurrenceRulesApi(eventIds: string[]): Promise<RecurrenceRuleDto[]> {
  const { data } = await http.get<ListBody<'recurrenceRules', RecurrenceRuleDto>>('/recurrence-rules', {
    params: { eventId: csv(eventIds), limit: MAX_LIMIT },
  });
  return data.data.recurrenceRules;
}

export async function createRecurrenceRuleApi(
  eventId: string,
  body: RecurrenceRuleInput,
): Promise<RecurrenceRuleDto> {
  const { data } = await http.post<{ data: { recurrenceRule: RecurrenceRuleDto } }>('/recurrence-rules', {
    eventId,
    ...body,
  });
  return data.data.recurrenceRule;
}

export async function updateRecurrenceRuleApi(
  ruleId: string,
  body: Partial<RecurrenceRuleInput>,
): Promise<RecurrenceRuleDto> {
  const { data } = await http.patch<{ data: { recurrenceRule: RecurrenceRuleDto } }>(
    `/recurrence-rules/${ruleId}`,
    body,
  );
  return data.data.recurrenceRule;
}

export async function previewRecurrenceApi(
  fiscalYearId: string,
  body: RecurrenceRuleInput,
): Promise<RecurrencePreviewDto> {
  const { data } = await http.post<{ data: { recurrencePreview: RecurrencePreviewDto } }>(
    '/recurrence-previews',
    { fiscalYearId, ...body },
  );
  return data.data.recurrencePreview;
}

// ─── Recurrence exceptions (skip / reschedule one session) ────────────────────

export interface RecurrenceExceptionInput {
  originalDate: string;
  type: 'SKIP' | 'RESCHEDULE';
  overrideDate?: string | null;
  overrideSessionStartTime?: string | null;
  overrideDurationMinutes?: number | null;
}

export async function getRecurrenceExceptionsApi(eventIds: string[]): Promise<RecurrenceExceptionDto[]> {
  const { data } = await http.get<ListBody<'recurrenceExceptions', RecurrenceExceptionDto>>(
    '/recurrence-exceptions',
    { params: { eventId: csv(eventIds), limit: MAX_LIMIT } },
  );
  return data.data.recurrenceExceptions;
}

export async function createRecurrenceExceptionApi(
  eventId: string,
  body: RecurrenceExceptionInput,
): Promise<RecurrenceExceptionDto> {
  const { data } = await http.post<{ data: { recurrenceException: RecurrenceExceptionDto } }>(
    '/recurrence-exceptions',
    { eventId, ...body },
  );
  return data.data.recurrenceException;
}

export async function updateRecurrenceExceptionApi(
  exceptionId: string,
  body: Partial<Omit<RecurrenceExceptionInput, 'originalDate'>>,
): Promise<RecurrenceExceptionDto> {
  const { data } = await http.patch<{ data: { recurrenceException: RecurrenceExceptionDto } }>(
    `/recurrence-exceptions/${exceptionId}`,
    body,
  );
  return data.data.recurrenceException;
}

export async function deleteRecurrenceExceptionApi(exceptionId: string): Promise<void> {
  await http.delete(`/recurrence-exceptions/${exceptionId}`);
}

// ─── Agenda items ─────────────────────────────────────────────────────────────

export interface AgendaItemInput {
  startTime: string;
  endTime: string;
  activity: string;
  sortOrder?: number;
}

export async function getAgendaItemsApi(eventIds: string[]): Promise<AgendaItemDto[]> {
  const { data } = await http.get<ListBody<'agendaItems', AgendaItemDto>>('/agenda-items', {
    params: { eventId: csv(eventIds), limit: MAX_LIMIT },
  });
  return data.data.agendaItems;
}

export async function createAgendaItemApi(eventId: string, body: AgendaItemInput): Promise<AgendaItemDto> {
  const { data } = await http.post<{ data: { agendaItem: AgendaItemDto } }>('/agenda-items', {
    eventId,
    ...body,
  });
  return data.data.agendaItem;
}

export async function updateAgendaItemApi(id: string, body: Partial<AgendaItemInput>): Promise<AgendaItemDto> {
  const { data } = await http.patch<{ data: { agendaItem: AgendaItemDto } }>(`/agenda-items/${id}`, body);
  return data.data.agendaItem;
}

export async function deleteAgendaItemApi(id: string): Promise<void> {
  await http.delete(`/agenda-items/${id}`);
}

// ─── Contributor assignments ──────────────────────────────────────────────────

export interface ContributorInput {
  userId: string;
  role: string;
  responsibility?: string | null;
}

export async function getContributorAssignmentsApi(eventIds: string[]): Promise<ContributorAssignmentDto[]> {
  const { data } = await http.get<ListBody<'contributorAssignments', ContributorAssignmentDto>>(
    '/contributor-assignments',
    { params: { eventId: csv(eventIds), limit: MAX_LIMIT } },
  );
  return data.data.contributorAssignments;
}

export async function createContributorAssignmentApi(
  eventId: string,
  body: ContributorInput,
): Promise<ContributorAssignmentDto> {
  const { data } = await http.post<{ data: { contributorAssignment: ContributorAssignmentDto } }>(
    '/contributor-assignments',
    { eventId, ...body },
  );
  return data.data.contributorAssignment;
}

/** Only `role` and `responsibility` can change. */
export async function updateContributorAssignmentApi(
  id: string,
  body: { role?: string; responsibility?: string | null },
): Promise<ContributorAssignmentDto> {
  const { data } = await http.patch<{ data: { contributorAssignment: ContributorAssignmentDto } }>(
    `/contributor-assignments/${id}`,
    body,
  );
  return data.data.contributorAssignment;
}

export async function deleteContributorAssignmentApi(id: string): Promise<void> {
  await http.delete(`/contributor-assignments/${id}`);
}

// ─── Club members (users of a club) ───────────────────────────────────────────

/** GET /users?clubId= (max 50 per page). */
export async function getClubMembersApi(clubId: string): Promise<ClubMember[]> {
  const { data } = await http.get<{ data: { userList: ClubMember[] } }>('/users', {
    params: { clubId, limit: 50 },
  });
  return data.data.userList;
}
