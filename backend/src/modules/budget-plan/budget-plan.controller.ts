import { Controller } from '@nestjs/common';
import { BudgetPlanService } from './services/budget-plan.service';

@Controller('budget-plans')
export class BudgetPlanController {
  constructor(private readonly budgetPlanService: BudgetPlanService) {}
}
