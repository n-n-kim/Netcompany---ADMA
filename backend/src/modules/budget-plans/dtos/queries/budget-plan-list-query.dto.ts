import { createZodDto } from 'nestjs-zod';
import z from 'zod';
import { BudgetPlanStatus } from '../../enums/budget-plan-status.enum';
import { BudgetPlanType } from '../../enums/budget-plan-type.enum';

export const budgetPlanListQuerySchema = z
  .object({
    search: z.string().trim().max(100).optional(),
    status: z.enum(BudgetPlanStatus).optional(),
    planType: z.enum(BudgetPlanType).optional(),
    clubId: z.uuid().optional(),
    fiscalYearId: z.uuid().optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export class BudgetPlanListQueryDto extends createZodDto(
  budgetPlanListQuerySchema,
) {}
