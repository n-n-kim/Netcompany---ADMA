import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { http } from '@/lib/axios';
import type { Club, EventFrequency, RecurrenceRule } from '@/types/planning';

/** A session as the operation sees it (EXCLUDED dates are not sessions). */
export type SessionState = 'UPCOMING' | 'OVERDUE' | 'COMPLETED' | 'CANCELLED';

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
}

export interface OperationEvent {
  id: string;
  budgetPlanId: string;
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
  /** First session still to come */
  nextSessionDate: string | null;
  /** Over every session of the event, whatever the filters */
  counts: Record<SessionState, number>;
}

export interface OperationFilters {
  clubId?: string;
  state?: SessionState;
  from?: string;
  to?: string;
  search?: string;
}

export const operationKeys = {
  all: ['event-operations'] as const,
  board: (f: OperationFilters) => [...operationKeys.all, 'board', f] as const,
  clubs: () => [...operationKeys.all, 'clubs'] as const,
};

export const operationApi = {
  board: (f: OperationFilters) =>
    http
      .get('/event-operations', {
        params: Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined && v !== '')),
      })
      .then((r) => r.data.data as { events: OperationEvent[]; sessions: OperationSession[] }),
  clubs: () => http.get('/clubs', { params: { limit: 100 } }).then((r) => r.data.data.clubList as Club[]),
};

export function useEventOperations(filters: OperationFilters) {
  return useQuery({
    queryKey: operationKeys.board(filters),
    queryFn: () => operationApi.board(filters),
    placeholderData: keepPreviousData,
  });
}

export function useOperationClubs(enabled: boolean) {
  return useQuery({ queryKey: operationKeys.clubs(), queryFn: operationApi.clubs, enabled, staleTime: 5 * 60_000 });
}
