import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { OccurrenceStatus } from '../../enums/occurrence.enum';

/** Operation phase: the board calls a scheduled session off, with the reason. */
export const cancelOccurrenceSchema = z.object({
  status: z.literal(OccurrenceStatus.CANCELLED),
  note: z.string().trim().min(1).max(255),
});
export type CancelOccurrenceBody = z.infer<typeof cancelOccurrenceSchema>;
export class CancelOccurrenceBodyDto extends createZodDto(cancelOccurrenceSchema) {}
