import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const lineSchema = z.object({
  itemId: z.uuid().nullable().optional(), annualPurchaseItemId: z.uuid().nullable().optional(),
  description: z.string().trim().min(1).max(250), categoryName: z.string().trim().max(150).nullable().optional(),
  actualQuantity: z.coerce.number().positive(), unit: z.string().trim().max(30).nullable().optional(),
  actualUnitPrice: z.coerce.number().nonnegative(),
}).refine((v) => !(v.itemId && v.annualPurchaseItemId), 'Only one planned reference is allowed');

export const createExpenseSchema = z.object({
  budgetPlanId: z.uuid(), invoiceNumber: z.string().trim().min(1).max(80), invoiceDate: z.iso.date(),
  vendorName: z.string().trim().min(1).max(200), description: z.string().trim().nullable().optional(),
  note: z.string().trim().nullable().optional(), items: z.array(lineSchema).min(1).max(100),
});
export type CreateExpenseBody = z.infer<typeof createExpenseSchema>;
export class CreateExpenseDto extends createZodDto(createExpenseSchema) {}
