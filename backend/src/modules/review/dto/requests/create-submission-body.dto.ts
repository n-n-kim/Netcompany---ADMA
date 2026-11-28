import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const createSubmissionSchema = z.object({
  budgetPlanId: z.uuid(),
});
export type CreateSubmissionBody = z.infer<typeof createSubmissionSchema>;
export class CreateSubmissionBodyDto extends createZodDto(createSubmissionSchema) {}
