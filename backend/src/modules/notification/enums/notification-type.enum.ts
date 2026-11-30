export enum NotificationType {
  /** a club sent a plan / ad-hoc event to the Chairman */
  SUBMITTED = 'SUBMITTED',
  /** the Chairman finished a review (approved or changes requested) or rejected it */
  REVIEWED = 'REVIEWED',
  /** a new message on a submission */
  COMMENT = 'COMMENT',
  /** a club submitted an expense invoice for financial review */
  EXPENSE_SUBMITTED = 'EXPENSE_SUBMITTED',
}
