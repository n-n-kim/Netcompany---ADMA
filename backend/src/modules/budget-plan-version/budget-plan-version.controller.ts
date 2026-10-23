import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Query,
  Body,
} from '@nestjs/common';
import { BudgetPlanVersionService } from './services/budget-plan-version.service';
import { BudgetPlanVersionListQueryDto } from './dtos/queries/budget-plan-version-list-query.dto';
import { CreateVersionCloneBodyDto } from './dtos/requests/create-version-clone.dto';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { UserPayload } from 'src/common/types/user-payload';
import { CoreResponse } from 'src/common/dto/response/success.response';

@Controller('budget-plan-versions')
export class BudgetPlanVersionController {
  constructor(private readonly versionService: BudgetPlanVersionService) { }

  /** GET /budget-plan-versions */
  @Get('/')
  async findAll(
    @Query() query: BudgetPlanVersionListQueryDto,
    @CurrentUser() currentUser: UserPayload,
  ): Promise<CoreResponse> {
    const data = await this.versionService.findAll(query, currentUser);
    return {
      message: 'Get budget plan version list successfully',
      data: { budgetPlanVersions: data.data, pagination: data.pagination },
    };
  }

  /** GET /budget-plan-versions/:id */
  @Get('/:id')
  async getBudgetPlanVersionDetail(
    @Param('id') id: string,
    @CurrentUser() currentUser: UserPayload,
  ): Promise<CoreResponse> {
    const data = await this.versionService.findOne(id, currentUser);
    return {
      message: 'Get budget plan version successfully',
      data: { budgetPlanVersion: data },
    };
  }

  /** POST /budget-plan-versions — tạo bản sửa */
  @Post('/')
  async createClone(
    @Body() body: CreateVersionCloneBodyDto,
    @CurrentUser() currentUser: UserPayload,
  ): Promise<CoreResponse> {
    const data = await this.versionService.createClone(body.budgetPlanId, currentUser);
    return {
      message: 'Create budget plan version revision successfully',
      data: { budgetPlanVersion: data },
    };
  }

  /** DELETE /budget-plan-versions/:id — hủy bản sửa */
  @Delete('/:id')
  async deleteClone(
    @Param('id') id: string,
    @CurrentUser() currentUser: UserPayload,
  ): Promise<void> {
    await this.versionService.deleteClone(id, currentUser);
  }

  /** POST /budget-plan-versions/:id/submission — nộp */
  @Post('/:id/submission')
  async submit(
    @Param('id') id: string,
    @CurrentUser() currentUser: UserPayload,
  ): Promise<CoreResponse> {
    const data = await this.versionService.submit(id, currentUser);
    return {
      message: 'Submit budget plan version successfully',
      data: { budgetPlanVersion: data },
    };
  }
}
