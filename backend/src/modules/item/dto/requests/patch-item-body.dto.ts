import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { QuantityMode } from '../../enums/quantity-mode.enum';
import { itemFields } from './create-item-body.dto';

export const patchItemSchema = z.object({ ...itemFields, quantityMode: z.enum(QuantityMode) }).partial();
export type PatchItemBody = z.infer<typeof patchItemSchema>;
export class PatchItemBodyDto extends createZodDto(patchItemSchema) {}
