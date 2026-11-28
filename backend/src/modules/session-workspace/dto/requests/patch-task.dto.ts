import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { TaskPriority } from '../../enums/task-priority.enum';
import { TaskStatus } from '../../enums/task-status.enum';
import { taskFields } from './create-task.dto';

export const patchTaskSchema = z
  .object({
    milestoneId: z.uuid(),
    title: taskFields.title,
    description: taskFields.description,
    priority: z.enum(TaskPriority),
    status: z.enum(TaskStatus),
    assigneeIds: z.array(z.uuid()).max(20),
    sortOrder: z.number().int(),
  })
  .partial();
export class PatchTaskDto extends createZodDto(patchTaskSchema) {}
