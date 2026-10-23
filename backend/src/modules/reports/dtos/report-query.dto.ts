import { createZodDto } from 'nestjs-zod';
import z from 'zod';

export const reportQuerySchema = z
  .object({
    fiscalYear: z.coerce.number().int().min(2000).max(2200).optional(),
    clubId: z.uuid().optional(),
    asOfDate: z.iso.date().optional(),
  })
  .strict();

export class ReportQueryDto extends createZodDto(reportQuerySchema) {}

