import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { ReportPeriod } from '../../enums/report-period.enum';

export const reportQuerySchema = z.object({
  fiscalYearId: z.uuid().optional(),
  clubId: z.uuid().optional(),
  period: z.enum(ReportPeriod).default(ReportPeriod.ANNUAL),
});
export type ReportQuery = z.infer<typeof reportQuerySchema>;
export class ReportQueryDto extends createZodDto(reportQuerySchema) {}
