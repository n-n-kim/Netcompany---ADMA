import { createZodDto } from 'nestjs-zod';
import z from 'zod';
import { BudgetPlanType } from '../../enums/budget-plan-type.enum';
import { budgetPlanGroupInputSchema } from './budget-plan-create.dto';

export const budgetPlanUpdateSchema = z
  .object({
    version: z.coerce.number().int().positive(),
    title: z.string().trim().min(3).max(255),
    description: z.string().trim().max(2_000).nullable().optional(),
    planType: z.enum(BudgetPlanType),
    startDate: z.iso.date().nullable().optional(),
    endDate: z.iso.date().nullable().optional(),
    groups: z.array(budgetPlanGroupInputSchema).max(50),
  })
  .strict()
  .superRefine((plan, context) => {
    if (plan.planType === BudgetPlanType.AD_HOC) {
      if (!plan.startDate) {
        context.addIssue({ code: 'custom', path: ['startDate'], message: 'startDate is required' });
      }
      if (!plan.endDate) {
        context.addIssue({ code: 'custom', path: ['endDate'], message: 'endDate is required' });
      }
    }
    if (plan.startDate && plan.endDate && plan.endDate < plan.startDate) {
      context.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: 'endDate must be on or after startDate',
      });
    }
  });

export class BudgetPlanUpdateDto extends createZodDto(
  budgetPlanUpdateSchema,
) {}
