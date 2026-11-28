import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { timestampFilterShape } from 'src/common/zod/list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { ExpenseStatus } from '../../enums/expense-status.enum';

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
