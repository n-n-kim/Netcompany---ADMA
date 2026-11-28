import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { milestoneFields } from './create-milestone.dto';

export const patchMilestoneSchema = z.object(milestoneFields).partial();
export class PatchMilestoneDto extends createZodDto(patchMilestoneSchema) {}
