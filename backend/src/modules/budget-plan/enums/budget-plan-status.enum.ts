export enum BudgetPlanStatus {
  /** Never submitted. */
  DRAFT = 'DRAFT',
  /** A submission is waiting for the Chairman (plan locked). */
  SUBMITTED = 'SUBMITTED',
  /** Club must fix and RESUBMIT. */
  CHANGES_REQUESTED = 'CHANGES_REQUESTED',
  /** Baseline exists; ADDITION (adjustment) submissions are allowed. */
  APPROVED = 'APPROVED',
  /** Final for this fiscal year. */
  REJECTED = 'REJECTED',
  OPERATING = 'OPERATING',
  CLOSED = 'CLOSED',
}
