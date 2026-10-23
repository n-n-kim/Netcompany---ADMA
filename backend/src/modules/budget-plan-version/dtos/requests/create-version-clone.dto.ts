import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const createVersionCloneSchema = z.object({
  budgetPlanId: z.string().uuid(),
});

export type CreateVersionCloneDto = z.infer<typeof createVersionCloneSchema>;

export class CreateVersionCloneBodyDto extends createZodDto(createVersionCloneSchema) {}
