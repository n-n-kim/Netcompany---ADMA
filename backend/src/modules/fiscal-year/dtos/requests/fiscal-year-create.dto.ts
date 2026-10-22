import { createZodDto } from "nestjs-zod";
import z from "zod";

export const fiscalYearUpdateSchema = z.object({

});

export class FiscalYearUpdateDto extends createZodDto(fiscalYearUpdateSchema) {}

