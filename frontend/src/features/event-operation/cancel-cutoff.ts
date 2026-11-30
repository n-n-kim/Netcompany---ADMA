import type { OperationEvent, OperationSession } from './api';

/** Same rule as the backend (common/utils/session-cutoff): cancel only up to 12 hours before the start. */
export const CANCEL_CUTOFF_HOURS = 12;
export const CANCEL_CLOSED_HINT = `A session can only be cancelled up to ${CANCEL_CUTOFF_HOURS} hours before it starts`;

/** True once the session starts in less than 12 hours (or has started). Times are in Vietnam time. */
export function cancelWindowClosed(
  session: Pick<OperationSession, 'occurrenceDate' | 'startTime'>,
  event: Pick<OperationEvent, 'startTime'>,
  now = new Date(),
): boolean {
  const time = (session.startTime ?? event.startTime ?? '00:00').slice(0, 5);
  const start = new Date(`${session.occurrenceDate}T${time}:00+07:00`).getTime();
  return now.getTime() > start - CANCEL_CUTOFF_HOURS * 3_600_000;
}
