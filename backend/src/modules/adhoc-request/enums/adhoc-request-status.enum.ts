/** Life of an ad-hoc request: like a plan's, but final once approved (no adjustment afterwards). */
export enum AdhocRequestStatus {
  /** Never submitted: the club adds its events. */
  DRAFT = 'DRAFT',
  /** A round is waiting for the Chairman (events locked). */
  SUBMITTED = 'SUBMITTED',
  /** The club fixes and resubmits. */
  CHANGES_REQUESTED = 'CHANGES_REQUESTED',
  /** Final: the events are scheduled. */
  APPROVED = 'APPROVED',
  /** Final. */
  REJECTED = 'REJECTED',
}
