import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { ReviewTargetType, ReviewDecision } from '../../enums/review.enum';

export const decisionInput = z
  .object({
    targetType: z.enum(ReviewTargetType),
    targetId: z.uuid(),
    /** null / omitted = the whole object */
    fieldName: z.string().max(60).nullish(),
    decision: z.enum([ReviewDecision.APPROVED, ReviewDecision.CHANGE_REQUESTED, ReviewDecision.REJECTED]),
    comment: z.string().trim().max(4000).nullish(),
  })
  .refine((d) => d.decision !== ReviewDecision.CHANGE_REQUESTED || Boolean(d.comment), {
    message: 'A change request needs a comment',
    path: ['comment'],
  });
export type DecisionInput = z.infer<typeof decisionInput>;

export const upsertReviewItemSchema = z.object({ submissionId: z.uuid() }).and(decisionInput);
export type UpsertReviewItemBody = z.infer<typeof upsertReviewItemSchema>;
export class UpsertReviewItemBodyDto extends createZodDto(upsertReviewItemSchema) {}
