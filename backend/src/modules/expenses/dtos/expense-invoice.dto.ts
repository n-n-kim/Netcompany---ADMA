import { createZodDto } from 'nestjs-zod';
import z from 'zod';
import { ExpenseInvoiceStatus } from '../enums/expense-invoice-status.enum';

const optionalText = (max: number) => z.string().trim().max(max).nullable().optional();

export const expenseItemSchema = z.object({
  budgetPlanItemId: z.uuid().nullable().optional(),
  description: z.string().trim().min(1, 'Item description is required').max(240),
  category: z.string().trim().min(1, 'Category is required').max(100),
  actualQuantity: z.coerce.number().positive('Quantity must be greater than zero').max(1_000_000),
  unit: z.string().trim().min(1, 'Unit is required').max(40),
  actualUnitPrice: z.coerce.number().min(0, 'Unit price cannot be negative').max(1_000_000_000_000),
});

export const expenseCreateSchema = z.object({
  budgetPlanId: z.uuid('Budget plan is required'),
  invoiceNumber: z.string().trim().min(1, 'Invoice number is required').max(80),
  invoiceDate: z.iso.date('Invoice date is required'),
  vendorName: z.string().trim().min(1, 'Vendor is required').max(160),
  description: optionalText(4_000),
  note: optionalText(4_000),
  items: z.array(expenseItemSchema).max(100).default([]),
}).strict();

export class ExpenseCreateDto extends createZodDto(expenseCreateSchema) {}

export const expenseUpdateSchema = z.object({
  version: z.coerce.number().int().positive(),
  budgetPlanId: z.uuid().optional(),
  invoiceNumber: z.string().trim().min(1).max(80).optional(),
  invoiceDate: z.iso.date().optional(),
  vendorName: z.string().trim().min(1).max(160).optional(),
  description: optionalText(4_000),
  note: optionalText(4_000),
  items: z.array(expenseItemSchema).max(100).optional(),
}).strict();

export class ExpenseUpdateDto extends createZodDto(expenseUpdateSchema) {}

export const expenseReviewUpdateSchema = expenseUpdateSchema.omit({ budgetPlanId: true });
export class ExpenseReviewUpdateDto extends createZodDto(expenseReviewUpdateSchema) {}

export const expenseVersionSchema = z.object({
  version: z.coerce.number().int().positive(),
}).strict();
export class ExpenseVersionDto extends createZodDto(expenseVersionSchema) {}

export const expenseRejectSchema = expenseVersionSchema.extend({
  reason: z.string().trim().min(3, 'Rejection reason is required').max(2_000),
}).strict();
export class ExpenseRejectDto extends createZodDto(expenseRejectSchema) {}

export const expenseListQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(ExpenseInvoiceStatus).optional(),
  scope: z.enum(['ALL', 'MY']).default('ALL'),
  allocation: z.enum(['ALL', 'PLANNED', 'UNPLANNED']).default('ALL'),
  clubId: z.uuid().optional(),
  fiscalYearId: z.uuid().optional(),
  fromDate: z.iso.date().optional(),
  toDate: z.iso.date().optional(),
  waitingDays: z.coerce.number().int().positive().max(365).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.enum(['OLDEST', 'NEWEST', 'HIGHEST_AMOUNT', 'CLUB']).default('NEWEST'),
}).strict();
export class ExpenseListQueryDto extends createZodDto(expenseListQuerySchema) {}

export type ExpenseItemInput = z.infer<typeof expenseItemSchema>;
