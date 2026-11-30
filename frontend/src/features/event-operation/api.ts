import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { http } from '@/lib/axios';
import type { Club, ClubMember, EventFrequency, RecurrenceRule } from '@/types/planning';

/** A session as the operation sees it (EXCLUDED dates are not sessions). */
/** From the clock (ICT): before start UPCOMING, during ONGOING, after end COMPLETED. */
export type SessionState = 'UPCOMING' | 'ONGOING' | 'COMPLETED' | 'CANCELLED';

export interface OperationSession {
  id: string;
  eventId: string;
  occurrenceDate: string;
  startTime: string | null;
  endTime: string | null;
  status: string;
  state: SessionState;
  note: string | null;
  budget: number;
  itemCount: number;
  /** 1-based position among the scheduled sessions of its event */
  sequenceNo: number;
  /** The club asked to cancel it; waiting for the board */
  pendingCancellation: boolean;
}

export interface OperationEvent {
  id: string;
  /** null for an event added by an ad-hoc request */
  budgetPlanId: string | null;
  adhocRequestId: string | null;
  clubId: string;
  title: string;
  location: string | null;
  frequency: EventFrequency;
  recurrenceRule: RecurrenceRule | null;
  expectedParticipants: number;
  startDate: string;
  endDate: string;
  startTime: string | null;
  endTime: string | null;
  /** Budget of every session still held */
  budget: number;
  assigneeCount: number;
  team: Array<{ userId: string; responsibility: string }>;
  /** First session still to come */
  nextSessionDate: string | null;
  /** Over every session of the event, whatever the filters */
  counts: Record<SessionState, number>;
}

export interface OperationFilters {
  fiscalYearId?: string;
  clubId?: string;
  state?: SessionState;
  from?: string;
  to?: string;
  search?: string;
  /** one session only (session page) */
  occurrenceId?: string;
  /** page of events; omitted = every event (calendar) */
  page?: number;
  limit?: number;
  /** a page counts clubs (with all their events) instead of events */
  pageBy?: 'event' | 'club';
}

export interface OperationBoard {
  events: OperationEvent[];
  sessions: OperationSession[];
  /** total = events matching the filters */
  pagination: { page: number; limit: number; total: number; totalPages: number };
  /** events matching the filters, whatever the page */
  eventCount?: number;
}

export const operationKeys = {
  all: ['event-operations'] as const,
  board: (f: OperationFilters) => [...operationKeys.all, 'board', f] as const,
  clubs: () => [...operationKeys.all, 'clubs'] as const,
  members: (clubId: string) => [...operationKeys.all, 'members', clubId] as const,
};

export const operationApi = {
  board: (f: OperationFilters) =>
    http
      .get('/event-operations', {
        params: Object.fromEntries(
          Object.entries(f).filter(([, v]) => v !== undefined && v !== ''),
        ),
      })
      .then((r) => r.data.data as OperationBoard),
  clubs: () =>
    http.get('/clubs', { params: { limit: 100 } }).then((r) => r.data.data.clubList as Club[]),
  members: (clubId: string) =>
    http
      .get('/users', { params: { clubId, limit: 50 } })
      .then((r) => r.data.data.userList as ClubMember[]),
};

export function useEventOperations(filters: OperationFilters) {
  return useQuery({
    queryKey: operationKeys.board(filters),
    queryFn: () => operationApi.board(filters),
    placeholderData: keepPreviousData,
  });
}

export function useOperationClubs(enabled: boolean) {
  return useQuery({
    queryKey: operationKeys.clubs(),
    queryFn: operationApi.clubs,
    enabled,
    staleTime: 5 * 60_000,
  });
}

/** Members of a club (owner + contributors), for names on the session card. */
export function useClubMembers(clubId: string | null) {
  return useQuery({
    queryKey: operationKeys.members(clubId ?? ''),
    queryFn: () => operationApi.members(clubId!),
    enabled: Boolean(clubId),
    staleTime: 5 * 60_000,
  });
}
