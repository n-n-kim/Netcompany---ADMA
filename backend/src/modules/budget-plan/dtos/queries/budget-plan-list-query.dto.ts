import { createZodDto } from 'nestjs-zod';
import z from 'zod';
import { BudgetPlanStatus } from '../../enums/budget-plan-status.enum';

export const budgetPlanListQuerySchema = z.object({
  fiscalYearId: z.string().uuid().optional(),
  clubId: z.string().uuid().optional(),
  status: z.nativeEnum(BudgetPlanStatus).optional(),
});

export class BudgetPlanListQueryDto extends createZodDto(budgetPlanListQuerySchema) {}

