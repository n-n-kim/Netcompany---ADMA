import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const replaceSelectionsSchema = z.object({
  itemId: z.uuid(),
  selections: z
    .array(z.object({ occurrenceId: z.uuid(), quantityOverride: z.number().positive().nullish() }))
    .max(500),
});
export type ReplaceSelectionsBody = z.infer<typeof replaceSelectionsSchema>;
export class ReplaceSelectionsBodyDto extends createZodDto(replaceSelectionsSchema) {}
