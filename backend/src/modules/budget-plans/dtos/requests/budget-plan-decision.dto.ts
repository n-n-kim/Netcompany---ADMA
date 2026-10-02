import { createZodDto } from 'nestjs-zod';
import z from 'zod';
import { BudgetPlanDecision } from '../../enums/budget-plan-decision.enum';

export const budgetPlanDecisionSchema = z
  .object({
    decision: z.enum(BudgetPlanDecision),
    comment: z.string().trim().max(2_000).optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.decision !== BudgetPlanDecision.APPROVE && !value.comment) {
      context.addIssue({
        code: 'custom',
        path: ['comment'],
        message: 'A comment is required when requesting changes or rejecting a plan',
      });
    }
  });

export class BudgetPlanDecisionDto extends createZodDto(
  budgetPlanDecisionSchema,
) {}
