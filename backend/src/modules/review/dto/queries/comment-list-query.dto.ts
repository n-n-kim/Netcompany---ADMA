import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { timestampFilterShape } from 'src/common/zod/list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';

// ─── Comments ───────────────────────────────────────────────────────────────

export const commentListQuerySchema = z.object({
  ...paginationQueryShape,
  limit: z.coerce.number().int().min(1).max(500).default(500),
  ids: uuidList.optional(),
  submissionId: uuidList.optional(),
  reviewItemId: uuidList.optional(),
  authorId: uuidList.optional(),
  replyToId: uuidList.optional(),
  body: z.string().optional(),
  ...timestampFilterShape,
});
export type CommentListQuery = z.infer<typeof commentListQuerySchema>;
export class CommentListQueryDto extends createZodDto(commentListQuerySchema) {}
