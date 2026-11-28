import { SessionState } from '../../enums/session-state.enum';

export type OperationSession = {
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
  /** The club asked to cancel it and the board has not decided yet */
  pendingCancellation: boolean;
};
