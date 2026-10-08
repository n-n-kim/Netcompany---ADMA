import { createZodDto } from "nestjs-zod";
import z from "zod";

const isoDateField = () =>
  z.string().datetime({ offset: true }).transform((val) => new Date(val));

export const fiscalYearUpdateSchema = z.object({

  submissionOpenDate: isoDateField().optional(),
  submissionDeadlineDate: isoDateField().optional(),
  targetBudgetPool: z.number().max(9000000000000000, "Ngân sách tối đa không được vượt quá 9 triệu tỷ").optional(),
});

export class FiscalYearUpdateDto extends createZodDto(fiscalYearUpdateSchema) { }

