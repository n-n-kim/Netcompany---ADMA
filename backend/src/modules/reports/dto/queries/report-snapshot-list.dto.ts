import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const reportSnapshotListSchema = z.object({
  fiscalYearId: z.uuid().optional(),
  clubId: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
export type ReportSnapshotListQuery = z.infer<typeof reportSnapshotListSchema>;
export class ReportSnapshotListDto extends createZodDto(reportSnapshotListSchema) {}
