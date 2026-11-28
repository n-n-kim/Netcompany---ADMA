import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { timestampFilterShape } from 'src/common/zod/list.zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';

// ─── threads ─────────────────────────────────────────────────────────────────

export const threadListSchema = z.object({
  ids: uuidList.optional(),
  occurrenceId: uuidList.optional(),
  title: z.string().optional(),
  body: z.string().optional(),
  createdBy: uuidList.optional(),
  commentCount: z.coerce.number().int().optional(),
  lastActivityAt: z.iso.datetime({ offset: true }).optional(),
  ...timestampFilterShape,
});
export class ThreadListDto extends createZodDto(threadListSchema) {}
