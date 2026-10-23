import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const eventSessionsQuerySchema = z.object({
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});

export type EventSessionsQuery = z.infer<typeof eventSessionsQuerySchema>;

export class EventSessionsQueryDto extends createZodDto(eventSessionsQuerySchema) {}
