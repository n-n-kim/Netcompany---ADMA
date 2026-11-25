/** Approval state of plan content rows (event, item, annual purchase item). */
export enum ApprovalState {
  /** Never approved: new row. */
  DRAFT = 'DRAFT',
  /** Part of the approved baseline. */
  APPROVED = 'APPROVED',
  /** Was approved, edited afterwards -> goes into the next ADDITION. */
  MODIFIED = 'MODIFIED',
}
