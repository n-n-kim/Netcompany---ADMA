import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { ReportPeriod } from '../../enums/report-period.enum';

export const reportQuerySchema = z.object({
  fiscalYearId: z.uuid().optional(),
  clubId: z.uuid().optional(),
  period: z.enum(ReportPeriod).default(ReportPeriod.ANNUAL),
  /** breakdown table shown on the page: its rows are paged (the others return their first page) */
  breakdown: z.enum(['clubs', 'events', 'categories']).optional(),
  breakdownPage: z.coerce.number().int().min(1).default(1),
  breakdownLimit: z.coerce.number().int().min(1).max(100).default(6),
});
export type ReportQuery = z.infer<typeof reportQuerySchema>;
export class ReportQueryDto extends createZodDto(reportQuerySchema) {}
