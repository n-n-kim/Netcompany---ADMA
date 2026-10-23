import { error } from "console";
import { createZodDto } from "nestjs-zod";
import z from "zod";

const isoDateField = () =>
  z
    .string()
    .datetime({ offset: true, error: "date is note valid" })
    .transform((val) => new Date(val));

export const fiscalYearUpdateSchema = z.object({
  submissionOpenDate: isoDateField(),
  submissionDeadlineDate: isoDateField().optional(),
  targetBudgetPool: z
    .number()
    .max(9000000000000000, "Budget is not allow to exceed 9 million billion")
    .optional(),
});

export class FiscalYearUpdateDto extends createZodDto(fiscalYearUpdateSchema) {}

