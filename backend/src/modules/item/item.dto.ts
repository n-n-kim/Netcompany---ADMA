import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { timestampFilterShape } from 'src/common/zod/list.zod';
import { ApprovalState } from 'src/common/enums/approval-state.enum';
import { QuantityMode } from './enums/quantity-mode.enum';

export const itemListQuerySchema = z.object({
  ...paginationQueryShape,
  limit: z.coerce.number().int().min(1).max(500).default(500),
  ids: uuidList.optional(),
  eventId: uuidList.optional(),
  categoryId: uuidList.optional(),
  vendorId: uuidList.optional(),
  code: z.string().optional(),
  name: z.string().optional(),
  description: z.string().optional(),
  unit: z.string().optional(),
  unitPrice: z.coerce.number().optional(),
  quantityMode: z.enum(QuantityMode).optional(),
  quantity: z.coerce.number().optional(),
  approvalState: z.enum(ApprovalState).optional(),
  ...timestampFilterShape,
});
export type ItemListQuery = z.infer<typeof itemListQuerySchema>;
export class ItemListQueryDto extends createZodDto(itemListQuerySchema) {}

const itemFields = {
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

export const patchItemSchema = z.object({ ...itemFields, quantityMode: z.enum(QuantityMode) }).partial();
export type PatchItemBody = z.infer<typeof patchItemSchema>;
export class PatchItemBodyDto extends createZodDto(patchItemSchema) {}
