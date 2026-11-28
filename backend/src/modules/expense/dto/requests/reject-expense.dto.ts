import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const rejectExpenseSchema = z.object({ reason: z.string().trim().min(3).max(1000) });
export class RejectExpenseDto extends createZodDto(rejectExpenseSchema) {}
