import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { TaskPriority } from '../../enums/task-priority.enum';
import { TaskStatus } from '../../enums/task-status.enum';

export const taskFields = {
  milestoneId: z.uuid(),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).nullish(),
  priority: z.enum(TaskPriority).default(TaskPriority.MEDIUM),
  status: z.enum(TaskStatus).default(TaskStatus.TODO),
  assigneeIds: z.array(z.uuid()).max(20).default([]),
  sortOrder: z.number().int().optional(),
};
export const createTaskSchema = z.object(taskFields);
export class CreateTaskDto extends createZodDto(createTaskSchema) {}
