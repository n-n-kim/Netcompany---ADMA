export enum EventFrequency {
  /** Pick the date directly, no rule. */
  ONCE = 'ONCE',
  /** Set up a rule first, then add / remove dates on the calendar. */
  WEEKLY = 'WEEKLY',
  MONTHLY = 'MONTHLY',
}

export enum MonthlyMode {
  /** e.g. every 15th */
  DAY_OF_MONTH = 'DAY_OF_MONTH',
  /** e.g. 2nd Tuesday, last Friday */
  NTH_WEEKDAY = 'NTH_WEEKDAY',
}
