import { Controller, Get, Query, Param, ParseUUIDPipe } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { UserPayload } from 'src/common/types/user-payload';
import { BudgetPlanListQueryDto } from './dto/queries/budget-plan-list-query.dto';
import { PlanDiffQueryDto } from './dto/queries/plan-diff-query.dto';
import { BudgetPlanService } from './services/budget-plan.service';

// ─── Controller / module ────────────────────────────────────────────────────

@Controller('budget-plans')
export class BudgetPlanController {
  constructor(private readonly planService: BudgetPlanService) {}

  @Get()
  async findAll(@Query() query: BudgetPlanListQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const result = await this.planService.findAll(query, user);
    return { message: 'Get budget plan list successfully', data: { budgetPlans: result.data, pagination: result.pagination } };
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Get budget plan successfully', data: { budgetPlan: await this.planService.findOne(id, user) } };
  }

  @Get(':id/summary')
  async summary(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Get budget plan summary successfully', data: { summary: await this.planService.summary(id, user) } };
  }

  @Get(':id/validation')
  async validation(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Validate budget plan successfully', data: { validation: await this.planService.validation(id, user) } };
  }

  @Get(':id/diff')
  async diff(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PlanDiffQueryDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    const against = (query as unknown as { against: 'approved' | 'latest' }).against;
    return { message: 'Get budget plan diff successfully', data: { diff: await this.planService.diff(id, against, user) } };
  }
}
