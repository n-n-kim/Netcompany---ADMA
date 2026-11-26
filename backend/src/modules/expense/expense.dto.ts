import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { timestampFilterShape } from 'src/common/zod/list.zod';
import { ExpenseStatus } from './enums/expense-status.enum';

export const expenseInvoiceListSchema = z.object({
  ...paginationQueryShape,
  ids: uuidList.optional(), budgetPlanId: uuidList.optional(), clubId: uuidList.optional(),
  submittedById: uuidList.optional(), reviewedById: uuidList.optional(),
  invoiceNumber: z.string().optional(), invoiceDate: z.iso.date().optional(), vendorName: z.string().optional(),
  description: z.string().optional(), note: z.string().optional(), total: z.coerce.number().optional(),
  status: z.enum(ExpenseStatus).optional(), version: z.coerce.number().int().optional(),
  submittedAt: z.iso.datetime({ offset: true }).optional(), reviewedAt: z.iso.datetime({ offset: true }).optional(),
  rejectionReason: z.string().optional(), ...timestampFilterShape,
});
export type ExpenseInvoiceListQuery = z.infer<typeof expenseInvoiceListSchema>;
export class ExpenseInvoiceListDto extends createZodDto(expenseInvoiceListSchema) {}

const lineSchema = z.object({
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

export const updateExpenseSchema = createExpenseSchema.omit({ budgetPlanId: true }).partial().extend({ version: z.number().int().positive() });
export type UpdateExpenseBody = z.infer<typeof updateExpenseSchema>;
export class UpdateExpenseDto extends createZodDto(updateExpenseSchema) {}

export const rejectExpenseSchema = z.object({ reason: z.string().trim().min(3).max(1000) });
export class RejectExpenseDto extends createZodDto(rejectExpenseSchema) {}

export const expenseDashboardSchema = z.object({ budgetPlanId: z.uuid().optional() });
export class ExpenseDashboardDto extends createZodDto(expenseDashboardSchema) {}
