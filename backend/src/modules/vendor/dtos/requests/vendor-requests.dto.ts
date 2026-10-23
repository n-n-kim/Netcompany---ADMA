import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const createVendorSchema = z.object({
  budgetPlanVersionId: z.uuid(),
  name: z.string().trim().min(1).max(255),
  phone: z.string().max(30).nullish(),
  email: z.email().max(255).nullish(),
  address: z.string().max(500).nullish(),
  sortOrder: z.number().int().optional(),
});

export type CreateVendorBody = z.infer<typeof createVendorSchema>;

export class CreateVendorBodyDto extends createZodDto(createVendorSchema) {}

// Không cho đổi budgetPlanVersionId, lineageId.
export const patchVendorSchema = z.object({
  name: z.string().trim().min(1).max(255).optional(),
  phone: z.string().max(30).nullable().optional(),
  email: z.email().max(255).nullable().optional(),
  address: z.string().max(500).nullable().optional(),
  sortOrder: z.number().int().optional(),
});

export type PatchVendorBody = z.infer<typeof patchVendorSchema>;

export class PatchVendorBodyDto extends createZodDto(patchVendorSchema) {}
