import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { timestampFilterShape } from 'src/common/zod/list.zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { TaskPriority } from '../../enums/task-priority.enum';
import { TaskStatus } from '../../enums/task-status.enum';

// ─── tasks ───────────────────────────────────────────────────────────────────

export const taskListSchema = z.object({
  ids: uuidList.optional(),
  milestoneId: uuidList.optional(),
  occurrenceId: uuidList.optional(),
  title: z.string().optional(),
  description: z.string().optional(),
  priority: z.enum(TaskPriority).optional(),
  status: z.enum(TaskStatus).optional(),
  /** tasks that have this person among their assignees */
  assigneeId: z.uuid().optional(),
  sortOrder: z.coerce.number().int().optional(),
  createdBy: uuidList.optional(),
  ...timestampFilterShape,
});
export class TaskListDto extends createZodDto(taskListSchema) {}
