import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { timestampFilterShape } from 'src/common/zod/list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { BudgetPlanStatus } from '../../enums/budget-plan-status.enum';

// ─── DTOs ───────────────────────────────────────────────────────────────────

export const budgetPlanListQuerySchema = z.object({
  ...paginationQueryShape,
  ids: uuidList.optional(),
  code: z.string().optional(),
  clubId: uuidList.optional(),
  fiscalYearId: uuidList.optional(),
  status: z.enum(BudgetPlanStatus).optional(),
  hasPendingAdjustment: z.stringbool().optional(),
  latestSubmissionId: uuidList.optional(),
  approvedSubmissionId: uuidList.optional(),
  approvedTotal: z.coerce.number().optional(),
  ...timestampFilterShape,
});
export type BudgetPlanListQuery = z.infer<typeof budgetPlanListQuerySchema>;
export class BudgetPlanListQueryDto extends createZodDto(budgetPlanListQuerySchema) {}
