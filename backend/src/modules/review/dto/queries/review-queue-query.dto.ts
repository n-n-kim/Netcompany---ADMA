import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';

// ─── Queue ──────────────────────────────────────────────────────────────────

export const reviewQueueQuerySchema = z.object({
  ...paginationQueryShape,
  limit: z.coerce.number().int().min(1).max(100).default(50),
  /** default: the planning year (next year) */
  fiscalYearId: z.uuid().optional(),
  status: z.string().optional(),
  q: z.string().optional(),
});
export type ReviewQueueQuery = z.infer<typeof reviewQueueQuerySchema>;
export class ReviewQueueQueryDto extends createZodDto(reviewQueueQuerySchema) {}
