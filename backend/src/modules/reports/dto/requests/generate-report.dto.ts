import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { reportQuerySchema } from '../queries/report-query.dto';

export const generateReportSchema = reportQuerySchema.extend({ fiscalYearId: z.uuid() });
export type GenerateReportBody = z.infer<typeof generateReportSchema>;
export class GenerateReportDto extends createZodDto(generateReportSchema) {}
