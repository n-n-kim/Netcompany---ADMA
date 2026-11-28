import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const planDiffQuerySchema = z.object({ against: z.enum(['approved', 'latest']).default('approved') });
export class PlanDiffQueryDto extends createZodDto(planDiffQuerySchema) {}
