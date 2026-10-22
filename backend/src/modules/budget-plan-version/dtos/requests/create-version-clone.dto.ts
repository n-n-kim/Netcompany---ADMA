import { createZodDto } from 'nestjs-zod';
import z from 'zod';

export const createVersionCloneSchema = z.object({
  sourceVersionId: z.string().uuid().optional(),
});

export class CreateVersionCloneDto extends createZodDto(createVersionCloneSchema) {}

