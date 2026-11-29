import { ConflictException } from '@nestjs/common';

/** A session can be called off only until this long before it starts. */
export const CANCEL_CUTOFF_HOURS = 12;

/** Start of a session in Vietnam time; a session without a time starts at midnight. */
export function sessionStart(date: string, time: string | null): Date {
  return new Date(`${date}T${(time ?? '00:00').slice(0, 5)}:00+07:00`);
}

/** True once the session is less than 12 hours away (or already started / past). */
export function cancelWindowClosed(date: string, time: string | null, now = new Date()): boolean {
  return now.getTime() > sessionStart(date, time).getTime() - CANCEL_CUTOFF_HOURS * 3_600_000;
}

/** Throws when the session is too close to cancel (cancel, cancellation request, approval). */
export function assertCanStillCancel(date: string, time: string | null): void {
  if (cancelWindowClosed(date, time)) {
    throw new ConflictException(`A session can only be cancelled up to ${CANCEL_CUTOFF_HOURS} hours before it starts`);
  }
}
