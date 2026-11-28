import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const createThreadSchema = z.object({
  occurrenceId: z.uuid(),
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().max(5000).nullish(),
});
export class CreateThreadDto extends createZodDto(createThreadSchema) {}
