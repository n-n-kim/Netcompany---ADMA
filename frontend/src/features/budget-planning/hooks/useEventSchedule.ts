import { useCallback, useMemo, useState } from 'react';
import {
  isRuleReady,
  plannedDates,
  regenerateOccurrences,
  toggleOccurrence,
  type EventSchedule,
  type OccurrenceDraft,
} from '../utils/eventSchedule';

/**
 * State of the Schedule step (create / edit event).
 * Step A: change frequency / rule / range -> dates are regenerated locally (no API call).
 * Step B: click calendar days to add, exclude or remove dates.
 * On save, send `{ ...schedule, occurrences }` with POST /events or PATCH /events/:id.
 *
 * Keep the hook mounted (or lift it up) while switching steps so nothing is lost.
 */
export function useEventSchedule(initial: { schedule: EventSchedule; occurrences?: OccurrenceDraft[] }) {
  const [schedule, setScheduleState] = useState<EventSchedule>(initial.schedule);
  const [occurrences, setOccurrences] = useState<OccurrenceDraft[]>(
    () => initial.occurrences ?? regenerateOccurrences(initial.schedule, []),
  );

  /** Step A: any change of frequency / rule / dates. */
  const updateSchedule = useCallback(
    (patch: Partial<EventSchedule>) => {
      const next: EventSchedule = { ...schedule, ...patch };
      if (next.frequency === 'ONCE') {
        next.recurrenceRule = null;
        next.endDate = next.startDate;
      }
      setScheduleState(next);
      setOccurrences((list) => regenerateOccurrences(next, list));
    },
    [schedule],
  );

  /** Step B: click on a calendar day. */
  const toggleDate = useCallback(
    (date: string) => setOccurrences((list) => toggleOccurrence(schedule, list, date)),
    [schedule],
  );

  /** Load what the server has (edit mode). */
  const reset = useCallback((next: { schedule: EventSchedule; occurrences: OccurrenceDraft[] }) => {
    setScheduleState(next.schedule);
    setOccurrences(next.occurrences);
  }, []);

  const planned = useMemo(() => plannedDates(occurrences), [occurrences]);

  return {
    schedule,
    occurrences,
    plannedDates: planned,
    /** Step B (calendar) can open: ONCE never needs it, recurring needs a rule that gives dates. */
    canEditCalendar: schedule.frequency !== 'ONCE' && isRuleReady(schedule),
    updateSchedule,
    toggleDate,
    reset,
    /** Body part for POST /events and PATCH /events/:id. */
    toPayload: () => ({ ...schedule, occurrences }),
  };
}
