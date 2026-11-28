import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { timestampFilterShape } from 'src/common/zod/list.zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';

export const commentListSchema = z.object({
  ids: uuidList.optional(),
  threadId: uuidList.optional(),
  parentId: uuidList.optional(),
  replyToId: uuidList.optional(),
  authorId: uuidList.optional(),
  body: z.string().optional(),
  ...timestampFilterShape,
});
export class CommentListDto extends createZodDto(commentListSchema) {}
