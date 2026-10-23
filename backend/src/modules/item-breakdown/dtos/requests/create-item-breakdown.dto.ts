import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { ItemBreakdownType } from '../../enums/item-breakdown-type.enum';

export const createItemBreakdownSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().nullish(),
  type: z.enum(ItemBreakdownType).default(ItemBreakdownType.EVENT),
});

export type CreateItemBreakdownBody = z.infer<typeof createItemBreakdownSchema>;

export class CreateItemBreakdownBodyDto extends createZodDto(createItemBreakdownSchema) {}
