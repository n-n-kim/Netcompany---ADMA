import { createZodDto } from 'nestjs-zod';
import z from 'zod';
import { ItemBreakdownType } from '../../enums/item-breakdown-type.enum';

export const itemBreakdownQuerySchema = z.object({
  type: z.nativeEnum(ItemBreakdownType).optional(),
});

export class ItemBreakdownQueryDto extends createZodDto(itemBreakdownQuerySchema) {}

