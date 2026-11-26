import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { timestampFilterShape } from 'src/common/zod/list.zod';

export const vendorListQuerySchema = z.object({
  ...paginationQueryShape,
  ids: uuidList.optional(),
  createdById: uuidList.optional(),
  clubId: uuidList.optional(),
  /** name contains (case-insensitive) */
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

const vendorFields = {
  name: z.string().trim().min(1).max(200),
  contactName: z.string().trim().max(150).nullish(),
  phone: z.string().trim().max(30).nullish(),
  email: z.union([z.email().max(255), z.literal('')]).nullish(),
  note: z.string().nullish(),
};

export const createVendorSchema = z.object(vendorFields);
export type CreateVendorBody = z.infer<typeof createVendorSchema>;
export class CreateVendorBodyDto extends createZodDto(createVendorSchema) {}

export const patchVendorSchema = z.object(vendorFields).partial();
export type PatchVendorBody = z.infer<typeof patchVendorSchema>;
export class PatchVendorBodyDto extends createZodDto(patchVendorSchema) {}
