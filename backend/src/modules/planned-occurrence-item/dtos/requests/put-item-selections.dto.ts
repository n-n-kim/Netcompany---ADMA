import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const ItemSelectionSchema = z.object({
  eventItemId: z.string().uuid(),
  isIncluded: z.boolean(),
});

export const PutItemSelectionsSchema = z.object({
  items: z.array(ItemSelectionSchema),
});

export class PutItemSelectionsDto extends createZodDto(PutItemSelectionsSchema) {}

