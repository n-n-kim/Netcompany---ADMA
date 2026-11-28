import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { timestampFilterShape } from 'src/common/zod/list.zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';

// ─── milestones ──────────────────────────────────────────────────────────────

export const milestoneListSchema = z.object({
  ids: uuidList.optional(),
  occurrenceId: uuidList.optional(),
  title: z.string().optional(),
  deadlineTime: z.string().optional(),
  location: z.string().optional(),
  sortOrder: z.coerce.number().int().optional(),
  createdBy: uuidList.optional(),
  ...timestampFilterShape,
});
export class MilestoneListDto extends createZodDto(milestoneListSchema) {}
