import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { ReportPeriod } from './enums/report-period.enum';

export const reportQuerySchema = z.object({
  fiscalYearId: z.uuid().optional(),
  clubId: z.uuid().optional(),
  period: z.enum(ReportPeriod).default(ReportPeriod.ANNUAL),
});
export type ReportQuery = z.infer<typeof reportQuerySchema>;
export class ReportQueryDto extends createZodDto(reportQuerySchema) {}

export const generateReportSchema = reportQuerySchema.extend({ fiscalYearId: z.uuid() });
export type GenerateReportBody = z.infer<typeof generateReportSchema>;
export class GenerateReportDto extends createZodDto(generateReportSchema) {}

export const reportSnapshotListSchema = z.object({
  fiscalYearId: z.uuid().optional(),
  clubId: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
export type ReportSnapshotListQuery = z.infer<typeof reportSnapshotListSchema>;
export class ReportSnapshotListDto extends createZodDto(reportSnapshotListSchema) {}
