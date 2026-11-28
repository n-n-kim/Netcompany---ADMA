import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';

// ─── DTOs ───────────────────────────────────────────────────────────────────

export const itemSelectionListQuerySchema = z.object({
  ...paginationQueryShape,
  limit: z.coerce.number().int().min(1).max(2000).default(2000),
  ids: uuidList.optional(),
  itemId: uuidList.optional(),
  occurrenceId: uuidList.optional(),
  quantityOverride: z.coerce.number().optional(),
  createdAt: z.iso.datetime({ offset: true }).optional(),
});
export type ItemSelectionListQuery = z.infer<typeof itemSelectionListQuerySchema>;
export class ItemSelectionListQueryDto extends createZodDto(itemSelectionListQuerySchema) {}
