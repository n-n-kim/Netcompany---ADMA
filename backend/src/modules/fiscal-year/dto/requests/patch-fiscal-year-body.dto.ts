import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const patchFiscalYearSchema = z.object({
  targetBudgetPool: z.number().min(0).max(1e15).optional(),
  planningOpenDate: z.iso.date().optional(),
  planningDeadlineDate: z.iso.date().optional(),
});
export type PatchFiscalYearBody = z.infer<typeof patchFiscalYearSchema>;
export class PatchFiscalYearBodyDto extends createZodDto(patchFiscalYearSchema) {}
