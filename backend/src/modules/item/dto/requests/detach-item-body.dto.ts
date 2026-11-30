import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { itemFields } from './create-item-body.dto';

/**
 * "This session only": the item leaves that session (its selection is removed) and a copy with
 * the changes is created for that session alone. Fields not sent are copied from the item.
 */
const { occurrenceIds: _ignored, ...fields } = itemFields;
export const detachItemSchema = z.object({
  occurrenceId: z.uuid(),
  ...z.object(fields).partial().shape,
});
export type DetachItemBody = z.infer<typeof detachItemSchema>;
export class DetachItemBodyDto extends createZodDto(detachItemSchema) {}
