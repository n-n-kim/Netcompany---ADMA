import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const createSubmissionSchema = z
  .object({
    /** Submit the annual plan ... */
    budgetPlanId: z.uuid().optional(),
    /** ... or an ad-hoc request (exactly one of the two). */
    adhocRequestId: z.uuid().optional(),
    /** The club's message (why the ad-hoc events are needed / what was fixed). */
    clubNote: z.string().trim().max(2000).optional(),
  })
  .refine((b) => Boolean(b.budgetPlanId) !== Boolean(b.adhocRequestId), {
    message: 'Send either budgetPlanId or adhocRequestId',
    path: ['budgetPlanId'],
  });
export type CreateSubmissionBody = z.infer<typeof createSubmissionSchema>;
export class CreateSubmissionBodyDto extends createZodDto(createSubmissionSchema) {}
