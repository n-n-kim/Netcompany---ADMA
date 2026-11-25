export enum SubmitType {
  /** First submit of the plan. */
  ORIGIN = 'ORIGIN',
  /** Answer to a change request. */
  RESUBMIT = 'RESUBMIT',
  /** Adjustment request on top of an approved plan. */
  ADDITION = 'ADDITION',
}

export enum SubmissionStatus {
  /** Submitted, chairman has not opened it yet. */
  PENDING = 'PENDING',
  /** Chairman started deciding. */
  IN_REVIEW = 'IN_REVIEW',
  APPROVED = 'APPROVED',
  /** Club answers with a RESUBMIT. */
  CHANGES_REQUESTED = 'CHANGES_REQUESTED',
  REJECTED = 'REJECTED',
  /** Club pulled it back before the review started. */
  WITHDRAWN = 'WITHDRAWN',
}

export enum ReviewTargetType {
  PLAN = 'PLAN',
  EVENT = 'EVENT',
  OCCURRENCE = 'OCCURRENCE',
  AGENDA_ITEM = 'AGENDA_ITEM',
  ASSIGNMENT = 'ASSIGNMENT',
  ITEM = 'ITEM',
  ANNUAL_PURCHASE_ITEM = 'ANNUAL_PURCHASE_ITEM',
  VENDOR = 'VENDOR',
}

export enum ReviewDecision {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  CHANGE_REQUESTED = 'CHANGE_REQUESTED',
  REJECTED = 'REJECTED',
}
