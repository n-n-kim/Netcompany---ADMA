import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { vendorFields } from './create-vendor-body.dto';

export const patchVendorSchema = z.object(vendorFields).partial();
export type PatchVendorBody = z.infer<typeof patchVendorSchema>;
export class PatchVendorBodyDto extends createZodDto(patchVendorSchema) {}
