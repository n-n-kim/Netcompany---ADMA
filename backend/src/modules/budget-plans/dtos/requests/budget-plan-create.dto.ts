import { createZodDto } from 'nestjs-zod';
import z from 'zod';
import { BudgetPlanGroupType } from '../../enums/budget-plan-group-type.enum';
import { BudgetPlanScheduleType } from '../../enums/budget-plan-schedule-type.enum';
import { BudgetPlanType } from '../../enums/budget-plan-type.enum';

const optionalText = (max: number) =>
  z.string().trim().min(1).max(max).optional();

export const budgetPlanItemInputSchema = z
  .object({
    name: z.string().trim().min(1).max(160),
    category: z.string().trim().min(1).max(100),
    unit: z.string().trim().min(1).max(40),
    unitPrice: z.coerce.number().positive().max(1_000_000_000_000),
    quantity: z.coerce.number().positive().max(1_000_000),
    occurrences: z.coerce.number().int().positive().max(366).default(1),
    participants: z.coerce.number().int().positive().max(1_000_000).optional(),
    activeMonths: z
      .array(z.coerce.number().int().min(1).max(12))
      .max(12)
      .default([])
      .transform((months) => [...new Set(months)].sort((a, b) => a - b)),
    notes: optionalText(2_000),
  })
  .strict();

export const budgetPlanGroupInputSchema = z
  .object({
    name: z.string().trim().min(1).max(160),
    type: z.enum(BudgetPlanGroupType),
    scheduleType: z.enum(BudgetPlanScheduleType).optional(),
    startDate: z.iso.date().optional(),
    endDate: z.iso.date().optional(),
    participants: z.coerce.number().int().positive().max(1_000_000).optional(),
    description: optionalText(2_000),
    items: z.array(budgetPlanItemInputSchema).max(100).default([]),
  })
  .strict()
  .superRefine((group, context) => {
    if (group.type === BudgetPlanGroupType.EVENT && !group.scheduleType) {
      context.addIssue({
        code: 'custom',
        path: ['scheduleType'],
        message: 'scheduleType is required for an event group',
      });
    }
    if (group.startDate && group.endDate && group.endDate < group.startDate) {
      context.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: 'endDate must be on or after startDate',
      });
    }
  });

export const budgetPlanCreateSchema = z
  .object({
    fiscalYearId: z.uuid('fiscalYearId must be a valid UUID'),
    clubId: z.uuid('clubId must be a valid UUID').optional(),
    title: z.string().trim().min(3).max(255).optional(),
    description: optionalText(2_000),
    planType: z.enum(BudgetPlanType).default(BudgetPlanType.ANNUAL),
    startDate: z.iso.date().optional(),
    endDate: z.iso.date().optional(),
    groups: z.array(budgetPlanGroupInputSchema).max(50).default([]),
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

export class BudgetPlanCreateDto extends createZodDto(
  budgetPlanCreateSchema,
) {}

export type BudgetPlanGroupInput = z.infer<typeof budgetPlanGroupInputSchema>;
export type BudgetPlanItemInput = z.infer<typeof budgetPlanItemInputSchema>;
