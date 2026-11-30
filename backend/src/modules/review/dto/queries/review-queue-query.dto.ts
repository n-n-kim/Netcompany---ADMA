import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';

// ─── Queue ──────────────────────────────────────────────────────────────────

export const reviewQueueQuerySchema = z.object({
  ...paginationQueryShape,
  limit: z.coerce.number().int().min(1).max(100).default(10),
  /** default: the planning year (next year) */
  fiscalYearId: z.uuid().optional(),
  /** queue status of the row (see QueueStatus) */
  status: z.enum(['PENDING_REVIEW', 'IN_REVIEW', 'CHANGES_REQUESTED', 'APPROVED', 'REJECTED', 'NOT_SUBMITTED']).optional(),
  /** club name, plan code or club owner name */
  q: z.string().trim().max(100).optional(),
});
export type ReviewQueueQuery = z.infer<typeof reviewQueueQuerySchema>;
export class ReviewQueueQueryDto extends createZodDto(reviewQueueQuerySchema) {}
