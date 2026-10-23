import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { ItemBreakdownType } from '../../enums/item-breakdown-type.enum';

export const itemBreakdownListQuerySchema = z.object({
  ...paginationQueryShape,
  ids: uuidList.optional(),
  name: z.string().optional(),
  description: z.string().optional(),
  type: z.enum(ItemBreakdownType).optional(),
  sortOrder: z.coerce.number().int().optional(),
  isActive: z.stringbool().optional(),
  createdAt: z.iso.datetime({ offset: true }).optional(),
  updatedAt: z.iso.datetime({ offset: true }).optional(),
});

export type ItemBreakdownListQuery = z.infer<typeof itemBreakdownListQuerySchema>;

export class ItemBreakdownListQueryDto extends createZodDto(itemBreakdownListQuerySchema) {}
