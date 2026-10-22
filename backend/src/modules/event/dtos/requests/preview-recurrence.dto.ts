import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { RecurrenceRuleInputSchema } from './create-event.dto';

export const PreviewRecurrenceSchema = z.object({
  fiscalYearId: z.string().uuid(),
  recurrenceRule: RecurrenceRuleInputSchema,
});

export class PreviewRecurrenceDto extends createZodDto(PreviewRecurrenceSchema) {}

