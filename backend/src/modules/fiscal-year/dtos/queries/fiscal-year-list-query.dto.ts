import { createZodDto } from "nestjs-zod";
import z from "zod";

export const fiscalYearListQuerySchema = z.object({
  limit: z.coerce.number().min(1).max(50).catch(10),
  year: z.coerce.number().optional(),
  search: z.string().optional().catch('')
});

export class FiscalYearListQueryDto extends createZodDto(fiscalYearListQuerySchema) { }
