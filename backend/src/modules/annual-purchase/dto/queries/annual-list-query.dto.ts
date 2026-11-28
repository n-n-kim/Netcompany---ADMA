import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { ApprovalState } from 'src/common/enums/approval-state.enum';
import { timestampFilterShape } from 'src/common/zod/list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';

// ─── DTOs ───────────────────────────────────────────────────────────────────

export const annualListQuerySchema = z.object({
  ...paginationQueryShape,
  limit: z.coerce.number().int().min(1).max(200).default(200),
  ids: uuidList.optional(),
  budgetPlanId: uuidList.optional(),
  vendorId: uuidList.optional(),
  code: z.string().optional(),
  name: z.string().optional(),
  description: z.string().optional(),
  unit: z.string().optional(),
  unitPrice: z.coerce.number().optional(),
  quantity: z.coerce.number().optional(),
  expectedMonth: z.coerce.number().int().optional(),
  approvalState: z.enum(ApprovalState).optional(),
  ...timestampFilterShape,
});
export type AnnualListQuery = z.infer<typeof annualListQuerySchema>;
export class AnnualListQueryDto extends createZodDto(annualListQuerySchema) {}
