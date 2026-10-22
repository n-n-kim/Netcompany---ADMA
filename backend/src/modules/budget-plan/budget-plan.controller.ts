import { Controller, Get, Param, Query } from '@nestjs/common';
import { BudgetPlanService } from './services/budget-plan.service';
import { BudgetPlanListQueryDto } from './dtos/queries/budget-plan-list-query.dto';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { UserPayload } from 'src/common/types/user-payload';
import { CoreResponse } from 'src/common/dto/response/success.response';

@Controller('budget-plans')
export class BudgetPlanController {
  constructor(private readonly budgetPlanService: BudgetPlanService) { }

  /** GET /budget-plans */
  @Get('/')
  async findAll(
    @Query() query: BudgetPlanListQueryDto,
    @CurrentUser() currentUser: UserPayload,
  ): Promise<CoreResponse> {
    const data = await this.budgetPlanService.findAll(query, currentUser);
    return {
      message: 'Get budget plan list successfully',
      data: {
        budgetPlanList: data.data,
        pagination: data.pagination,
      },
    };
  }

  /** GET /budget-plans/:id */
  @Get('/:id')
  async findOne(
    @Param('id') id: string,
    @CurrentUser() currentUser: UserPayload,
  ): Promise<CoreResponse> {
    const data = await this.budgetPlanService.findOne(id, currentUser);
    return {
      message: 'Get budget plan successfully',
      data: { budgetPlan: data },
    };
  }
}
