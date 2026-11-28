import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { QuantityMode } from '../../enums/quantity-mode.enum';

export const itemFields = {
  categoryId: z.uuid(),
  vendorId: z.uuid().nullish(),
  code: z.string().trim().max(30).nullish(),
  name: z.string().trim().min(1).max(200),
  description: z.string().nullish(),
  unit: z.string().trim().max(30).nullish(),
  unitPrice: z.number().min(0).max(1e15),
  quantityMode: z.enum(QuantityMode).default(QuantityMode.FIXED),
  quantity: z.number().positive().max(1e9),
  /** Dates the item is used on. Create: empty/omitted = every planned date. Patch: replaces the selection. */
  occurrenceIds: z.array(z.uuid()).max(500).optional(),
};

export const createItemSchema = z.object({ eventId: z.uuid(), ...itemFields });
export type CreateItemBody = z.infer<typeof createItemSchema>;
export class CreateItemBodyDto extends createZodDto(createItemSchema) {}
