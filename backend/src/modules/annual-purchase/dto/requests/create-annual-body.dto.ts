import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const annualFields = {
  vendorId: z.uuid().nullish(),
  code: z.string().trim().max(30).nullish(),
  name: z.string().trim().min(1).max(200),
  description: z.string().nullish(),
  unit: z.string().trim().max(30).nullish(),
  unitPrice: z.number().min(0).max(1e15),
  quantity: z.number().positive().max(1e9),
  expectedMonth: z.number().int().min(1).max(12).nullish(),
};

export const createAnnualSchema = z.object({ budgetPlanId: z.uuid(), ...annualFields });
export type CreateAnnualBody = z.infer<typeof createAnnualSchema>;
export class CreateAnnualBodyDto extends createZodDto(createAnnualSchema) {}
