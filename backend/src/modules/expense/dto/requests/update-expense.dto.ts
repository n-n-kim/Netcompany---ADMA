import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { createExpenseSchema } from './create-expense.dto';

export const updateExpenseSchema = createExpenseSchema.omit({ budgetPlanId: true }).partial().extend({ version: z.number().int().positive() });
export type UpdateExpenseBody = z.infer<typeof updateExpenseSchema>;
export class UpdateExpenseDto extends createZodDto(updateExpenseSchema) {}
