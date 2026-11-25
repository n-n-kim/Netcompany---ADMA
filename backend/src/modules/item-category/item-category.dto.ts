import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { timestampFilterShape } from 'src/common/zod/list.zod';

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

export const createItemCategorySchema = z.object({
  eventId: z.uuid(),
  name: z.string().trim().min(1).max(150),
  sortOrder: z.number().int().optional(),
});
export type CreateItemCategoryBody = z.infer<typeof createItemCategorySchema>;
export class CreateItemCategoryBodyDto extends createZodDto(createItemCategorySchema) {}

export const patchItemCategorySchema = z.object({
  name: z.string().trim().min(1).max(150).optional(),
  sortOrder: z.number().int().optional(),
});
export type PatchItemCategoryBody = z.infer<typeof patchItemCategorySchema>;
export class PatchItemCategoryBodyDto extends createZodDto(patchItemCategorySchema) {}
