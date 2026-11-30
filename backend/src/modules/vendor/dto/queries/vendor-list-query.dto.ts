import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { timestampFilterShape } from 'src/common/zod/list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';

export const vendorListQuerySchema = z.object({
  ...paginationQueryShape,
  ids: uuidList.optional(),
  createdById: uuidList.optional(),
  clubId: uuidList.optional(),
  /** name, contact, phone or email contains (case-insensitive) */
  q: z.string().trim().max(100).optional(),
  name: z.string().optional(),
  contactName: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().optional(),
  note: z.string().optional(),
  ...timestampFilterShape,
});
export type VendorListQuery = z.infer<typeof vendorListQuerySchema>;
export class VendorListQueryDto extends createZodDto(vendorListQuerySchema) {}
