import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { timeString } from '../../../event/dto/requests/create-event.dto';

export const milestoneFields = {
  title: z.string().trim().min(1).max(200),
  deadlineTime: timeString.nullish(),
  location: z.string().trim().max(200).nullish(),
  sortOrder: z.number().int().optional(),
};
export const createMilestoneSchema = z.object({ occurrenceId: z.uuid(), ...milestoneFields });
export class CreateMilestoneDto extends createZodDto(createMilestoneSchema) {}
