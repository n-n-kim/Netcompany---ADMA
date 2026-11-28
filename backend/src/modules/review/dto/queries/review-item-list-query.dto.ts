import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { timestampFilterShape } from 'src/common/zod/list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { ReviewTargetType, ReviewDecision } from '../../enums/review.enum';

// ─── Review items ───────────────────────────────────────────────────────────

export const reviewItemListQuerySchema = z.object({
  ...paginationQueryShape,
  limit: z.coerce.number().int().min(1).max(2000).default(2000),
  ids: uuidList.optional(),
  submissionId: uuidList.optional(),
  targetType: z.enum(ReviewTargetType).optional(),
  targetId: uuidList.optional(),
  fieldName: z.string().optional(),
  decision: z.enum(ReviewDecision).optional(),
  comment: z.string().optional(),
  carriedFromId: uuidList.optional(),
  resolvedInSubmissionId: uuidList.optional(),
  decidedById: uuidList.optional(),
  decidedAt: z.iso.datetime({ offset: true }).optional(),
  ...timestampFilterShape,
});
export type ReviewItemListQuery = z.infer<typeof reviewItemListQuerySchema>;
export class ReviewItemListQueryDto extends createZodDto(reviewItemListQuerySchema) {}
