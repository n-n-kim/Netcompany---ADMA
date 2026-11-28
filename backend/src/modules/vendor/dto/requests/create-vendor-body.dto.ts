import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const vendorFields = {
  name: z.string().trim().min(1).max(200),
  contactName: z.string().trim().max(150).nullish(),
  phone: z.string().trim().max(30).nullish(),
  email: z.union([z.email().max(255), z.literal('')]).nullish(),
  note: z.string().nullish(),
};

export const createVendorSchema = z.object(vendorFields);
export type CreateVendorBody = z.infer<typeof createVendorSchema>;
export class CreateVendorBodyDto extends createZodDto(createVendorSchema) {}
