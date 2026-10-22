import { Controller, Get, Param, Query, Req } from '@nestjs/common';
import { BudgetPlanService } from './services/budget-plan.service';
import { BudgetPlanListQueryDto } from './dtos/queries/budget-plan-list-query.dto';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { Request } from 'express';

@Controller('budget-plans')
export class BudgetPlanController {
  constructor(private readonly budgetPlanService: BudgetPlanService) {}

  @Get('/')
  async getBudgetPlans(
    @Query() query: BudgetPlanListQueryDto,
    @Req() req: Request,
  ): Promise<CoreResponse> {
    const user = (req as any).user;
    const data = await this.budgetPlanService.getBudgetPlans(query, user);
    return {
      message: 'Get budget plans successfully',
      data: {
        budgetPlans: data,
      },
    };
  }

  @Get('/:planId')
  async getBudgetPlanDetail(
    @Param('planId') planId: string,
    @Req() req: Request,
  ): Promise<CoreResponse> {
    const user = (req as any).user;
    const data = await this.budgetPlanService.getBudgetPlanById(planId, user);
    return {
      message: 'Get budget plan detail successfully',
      data: {
        budgetPlan: data,
      },
    };
  }
}

