import { Event } from '../../../event/entities/event.entity';
import { SessionState } from '../../enums/session-state.enum';

export type OperationEvent = {
  id: string;
  /** Event of the annual plan ... */
  budgetPlanId: string | null;
  /** ... or added during the year by an approved ad-hoc request */
  adhocRequestId: string | null;
  clubId: string;
  title: string;
  location: string | null;
  frequency: string;
  recurrenceRule: Event['recurrenceRule'];
  expectedParticipants: number;
  startDate: string;
  endDate: string;
  startTime: string | null;
  endTime: string | null;
  /** Budget of every session still held (whatever the filters) */
  budget: number;
  assigneeCount: number;
  /** People on the event (ids only: names come from GET /users) */
  team: Array<{ userId: string; responsibility: string }>;
  /** Date of the first session still to come (whatever the filters) */
  nextSessionDate: string | null;
  /** Counts over every session of the event (whatever the filters) */
  counts: Record<SessionState, number>;
};
