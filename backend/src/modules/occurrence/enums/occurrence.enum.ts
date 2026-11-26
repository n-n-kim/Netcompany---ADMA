export enum OccurrenceSource {
  /** Generated from the recurrence rule. */
  RULE = 'RULE',
  /** Added on the calendar by the user (or the date of a ONCE event). */
  MANUAL = 'MANUAL',
}

export enum OccurrenceStatus {
  // planning
  PLANNED = 'PLANNED',
  /** A rule date removed by the user; kept so regenerating the rule does not bring it back. */
  EXCLUDED = 'EXCLUDED',
  // operation
  SCHEDULED = 'SCHEDULED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}
