import { Controller } from '@nestjs/common';
import { BudgetPlanVersionService } from './services/budget-plan-version.service';

@Controller('budget-plans/:planId/versions')
export class BudgetPlanVersionController {
  constructor(private readonly versionService: BudgetPlanVersionService) {}
}
