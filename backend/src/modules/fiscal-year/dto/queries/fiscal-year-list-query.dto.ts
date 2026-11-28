import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { timestampFilterShape } from 'src/common/zod/list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { FiscalYearStatus } from '../../enums/fiscal-year-status.enum';

// ─── DTOs ───────────────────────────────────────────────────────────────────

export const fiscalYearListQuerySchema = z.object({
  ...paginationQueryShape,
  ids: uuidList.optional(),
  year: z.coerce.number().int().optional(),
  status: z.enum(FiscalYearStatus).optional(),
  targetBudgetPool: z.coerce.number().optional(),
  planningOpenDate: z.iso.date().optional(),
  planningDeadlineDate: z.iso.date().optional(),
  publishedById: uuidList.optional(),
  ...timestampFilterShape,
});
export type FiscalYearListQuery = z.infer<typeof fiscalYearListQuerySchema>;
export class FiscalYearListQueryDto extends createZodDto(fiscalYearListQuerySchema) {}
