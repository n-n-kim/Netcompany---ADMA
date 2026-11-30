import { OperationEvent } from './operation-event.response';
import { OperationSession } from './operation-session.response';

/** GET /event-operations: a page of events with their sessions matching the filters. */
export type OperationBoard = {
  events: OperationEvent[];
  sessions: OperationSession[];
  /** total = events matching the filters (clubs with pageBy=club) */
  pagination: { page: number; limit: number; total: number; totalPages: number };
  /** events matching the filters, whatever the page */
  eventCount?: number;
};
