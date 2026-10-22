import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { BudgetPlanStatus } from '../../enums/budget-plan-status.enum';

export const budgetPlanListQuerySchema = z.object({
  ids: uuidList.optional(),
  clubId: uuidList.optional(),
  fiscalYearId: uuidList.optional(),
  status: z.nativeEnum(BudgetPlanStatus).optional(),
  latestSubmittedVersionId: uuidList.optional(),
  createdAt: z.string().datetime({ offset: true }).optional(),
  updatedAt: z.string().datetime({ offset: true }).optional(),
});

export type BudgetPlanListQuery = z.infer<typeof budgetPlanListQuerySchema>;

export class BudgetPlanListQueryDto extends createZodDto(budgetPlanListQuerySchema) {}
