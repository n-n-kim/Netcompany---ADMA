import { Session } from './generate-sessions';

/** Các buổi (kể cả endAt qua nửa đêm) nằm ngoài khoảng startedDate..endedDate của fiscal year. */
export function findSessionsOutsideFiscalYear(
  sessions: Session[],
  fiscalYear: { startedDate: Date; endedDate: Date },
): Session[] {
  return sessions.filter(
    (s) => s.startAt < fiscalYear.startedDate || s.endAt > fiscalYear.endedDate,
  );
}

function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Agenda item có nằm trong khung buổi `sessionStartTime .. +duration` không (xét qua nửa đêm).
 * endTime < startTime nghĩa là qua nửa đêm.
 */
export function agendaFitsSession(
  agenda: { startTime: string; endTime: string },
  rule: { sessionStartTime: string; sessionDurationMinutes: number },
): boolean {
  const day = 1440;
  const relativeStart = (toMinutes(agenda.startTime) - toMinutes(rule.sessionStartTime) + day) % day;
  const length = (toMinutes(agenda.endTime) - toMinutes(agenda.startTime) + day) % day;
  return relativeStart + length <= rule.sessionDurationMinutes;
}
