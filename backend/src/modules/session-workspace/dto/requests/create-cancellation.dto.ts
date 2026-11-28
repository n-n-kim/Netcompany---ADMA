import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const createCancellationSchema = z.object({ occurrenceId: z.uuid(), reason: z.string().trim().min(1).max(1000) });
export class CreateCancellationDto extends createZodDto(createCancellationSchema) {}
