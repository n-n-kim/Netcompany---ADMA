import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { timestampFilterShape } from 'src/common/zod/list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';

export const itemCategoryListQuerySchema = z.object({
  ...paginationQueryShape,
  limit: z.coerce.number().int().min(1).max(200).default(200),
  ids: uuidList.optional(),
  eventId: uuidList.optional(),
  name: z.string().optional(),
  sortOrder: z.coerce.number().int().optional(),
  ...timestampFilterShape,
});
export type ItemCategoryListQuery = z.infer<typeof itemCategoryListQuerySchema>;
export class ItemCategoryListQueryDto extends createZodDto(itemCategoryListQuerySchema) {}
