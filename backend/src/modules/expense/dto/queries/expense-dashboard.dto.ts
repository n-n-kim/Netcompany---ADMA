import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const expenseDashboardSchema = z.object({ budgetPlanId: z.uuid().optional() });
export class ExpenseDashboardDto extends createZodDto(expenseDashboardSchema) {}
