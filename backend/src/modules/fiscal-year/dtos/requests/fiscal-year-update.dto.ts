import { createZodDto } from "nestjs-zod";
import z from "zod";

const isoDateField = () =>
  z.string().datetime({ offset: true }).transform((val) => new Date(val));

export const fiscalYearUpdateSchema = z.object({
  title: z.string().optional(),
  submissionOpenDate: isoDateField().optional(),
  submissionDeadlineDate: isoDateField().optional(),
  targetBudgetPool: z.number().int().optional(),
});

export class FiscalYearUpdateDto extends createZodDto(fiscalYearUpdateSchema) { }

