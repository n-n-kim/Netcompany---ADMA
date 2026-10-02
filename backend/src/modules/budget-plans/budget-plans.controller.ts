import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { BudgetPlanListQueryDto } from './dtos/queries/budget-plan-list-query.dto';
import { BudgetPlanCreateDto } from './dtos/requests/budget-plan-create.dto';
import { BudgetPlanDecisionDto } from './dtos/requests/budget-plan-decision.dto';
import { BudgetPlanUpdateDto } from './dtos/requests/budget-plan-update.dto';
import { BudgetPlansService } from './services/budget-plans.service';

@ApiTags('budget-plans')
@Controller('budget-plans')
export class BudgetPlansController {
  constructor(private readonly budgetPlansService: BudgetPlansService) {}

  @Get()
  @ApiOperation({ summary: 'List budget plans visible to the current user' })
  @ApiOkResponse({ description: 'Budget plans returned' })
  async list(
    @Req() request: Request,
    @Query() query: BudgetPlanListQueryDto,
  ): Promise<CoreResponse> {
    const result = await this.budgetPlansService.list(
      this.actorId(request),
      query,
    );
    return {
      message: 'Get budget plans successfully',
      data: { budgetPlans: result.budgetPlans },
      metadata: result.pagination,
    };
  }

  @Get('status')
  @ApiOperation({ summary: 'Show budget plans module status' })
  getStatus() {
    return { module: 'budget-plans', status: 'implemented' as const };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a budget plan with groups and items' })
  async getById(
    @Req() request: Request,
    @Param('id') id: string,
  ): Promise<CoreResponse> {
    const budgetPlan = await this.budgetPlansService.getById(
      this.actorId(request),
      id,
    );
    return {
      message: 'Get budget plan successfully',
      data: { budgetPlan },
    };
  }

  @Post()
  @ApiOperation({ summary: 'Create a draft budget plan' })
  @ApiCreatedResponse({ description: 'Draft budget plan created' })
  async createDraft(
    @Req() request: Request,
    @Body() dto: BudgetPlanCreateDto,
  ): Promise<CoreResponse> {
    const budgetPlan = await this.budgetPlansService.createDraft(
      this.actorId(request),
      dto,
    );
    return {
      message: 'Create draft budget plan successfully',
      data: { budgetPlan },
    };
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Replace the editable contents of a draft plan' })
  async updateDraft(
    @Req() request: Request,
    @Param('id') id: string,
    @Body() dto: BudgetPlanUpdateDto,
  ): Promise<CoreResponse> {
    const budgetPlan = await this.budgetPlansService.updateDraft(
      this.actorId(request),
      id,
      dto,
    );
    return {
      message: 'Save draft budget plan successfully',
      data: { budgetPlan },
    };
  }

  @Post(':id/submit')
  @ApiOperation({ summary: 'Submit a complete plan for Chairman review' })
  async submit(
    @Req() request: Request,
    @Param('id') id: string,
  ): Promise<CoreResponse> {
    const budgetPlan = await this.budgetPlansService.submit(
      this.actorId(request),
      id,
    );
    return {
      message: 'Budget plan submitted for review',
      data: { budgetPlan },
    };
  }

  @Post(':id/decision')
  @ApiOperation({ summary: 'Approve, reject, or request changes as Chairman' })
  async decide(
    @Req() request: Request,
    @Param('id') id: string,
    @Body() dto: BudgetPlanDecisionDto,
  ): Promise<CoreResponse> {
    const budgetPlan = await this.budgetPlansService.decide(
      this.actorId(request),
      id,
      dto,
    );
    return {
      message: 'Budget plan decision recorded',
      data: { budgetPlan },
    };
  }

  private actorId(request: Request): string {
    const actorId = (request as Request & { user?: { sub?: string } }).user?.sub;
    if (!actorId) {
      throw new UnauthorizedException('Authenticated user not found');
    }
    return actorId;
  }
}
