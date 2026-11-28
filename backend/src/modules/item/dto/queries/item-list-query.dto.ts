import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { ApprovalState } from 'src/common/enums/approval-state.enum';
import { timestampFilterShape } from 'src/common/zod/list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { QuantityMode } from '../../enums/quantity-mode.enum';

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
