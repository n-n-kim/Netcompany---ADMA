import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const expenseDashboardSchema = z.object({
  budgetPlanId: z.uuid().optional(),
  /** plans of this fiscal year (default: the year being operated); ignored with budgetPlanId */
  fiscalYearId: z.uuid().optional(),
  /** page of the event table (summary, categories and plans always cover the whole scope) */
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});
export type ExpenseDashboardQuery = z.infer<typeof expenseDashboardSchema>;
export class ExpenseDashboardDto extends createZodDto(expenseDashboardSchema) {}
