import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const CreateAnnualPurchaseSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  description: z.string().optional().nullable(),
  vendorId: z.uuid().optional().nullable(),
  quantity: z.number().positive('Quantity must be greater than 0'),
  unitPrice: z.number().min(0, 'UnitPrice cannot be negative'),
  sortOrder: z.number().int().default(0),
});

export class CreateAnnualPurchaseDto extends createZodDto(CreateAnnualPurchaseSchema) {}

export const PatchAnnualPurchaseSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().optional().nullable(),
  vendorId: z.uuid().optional().nullable(),
  quantity: z.number().positive().optional(),
  unitPrice: z.number().min(0).optional(),
  sortOrder: z.number().int().optional(),
});

export class PatchAnnualPurchaseDto extends createZodDto(PatchAnnualPurchaseSchema) {}

