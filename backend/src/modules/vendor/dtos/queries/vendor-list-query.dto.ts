import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';

export const vendorListQuerySchema = z.object({
  ...paginationQueryShape,
  ids: uuidList.optional(),
  budgetPlanVersionId: uuidList.optional(),
  lineageId: uuidList.optional(),
  name: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().optional(),
  address: z.string().optional(),
  sortOrder: z.coerce.number().int().optional(),
  createdAt: z.iso.datetime({ offset: true }).optional(),
  updatedAt: z.iso.datetime({ offset: true }).optional(),
});

export type VendorListQuery = z.infer<typeof vendorListQuerySchema>;

export class VendorListQueryDto extends createZodDto(vendorListQuerySchema) {}
