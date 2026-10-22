import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { BudgetPlanVersionStatus } from '../../enums/budget-plan-version-status.enum';

export const budgetPlanVersionListQuerySchema = z.object({
  ids: uuidList.optional(),
  budgetPlanId: uuidList.optional(),
  versionNo: z.coerce.number().int().positive().optional(),
  status: z.nativeEnum(BudgetPlanVersionStatus).optional(),
  parentVersionId: uuidList.optional(),
  /** Lọc theo submitted_by (uuid list) */
  submittedBy: uuidList.optional(),
  submittedAt: z.string().datetime({ offset: true }).optional(),
  createdAt: z.string().datetime({ offset: true }).optional(),
  updatedAt: z.string().datetime({ offset: true }).optional(),
});

export type BudgetPlanVersionListQuery = z.infer<typeof budgetPlanVersionListQuerySchema>;

export class BudgetPlanVersionListQueryDto extends createZodDto(budgetPlanVersionListQuerySchema) {}
