
/**
 * Event operation board: the events of approved plans with their sessions, for the Events list.
 * A computed endpoint (rule 1 of AGENTS.md): it joins plan, event, occurrence and budget, so it
 * returns plain objects; related rows are referenced by id only (clubId, budgetPlanId).
 */

/**
 * Status of a session as the operation sees it, from the clock (ICT):
 * before its start UPCOMING, between start and end ONGOING, after its end COMPLETED.
 * A session without times is ONGOING for the whole day. CANCELLED comes from the occurrence.
 */
export enum SessionState {
  UPCOMING = 'UPCOMING',
  ONGOING = 'ONGOING',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}
