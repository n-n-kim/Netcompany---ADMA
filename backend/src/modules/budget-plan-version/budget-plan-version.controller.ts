import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Query,
  Body,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { BudgetPlanVersionService } from './services/budget-plan-version.service';
import { CreateVersionCloneDto } from './dtos/requests/create-version-clone.dto';
import { SubmitVersionDto } from './dtos/requests/submit-version.dto';

@Controller()
export class BudgetPlanVersionController {
  constructor(private readonly versionService: BudgetPlanVersionService) {}

  @Get('budget-plans/:planId/versions')
  async getVersions(
    @Param('planId') planId: string,
    @Req() req: Request,
  ): Promise<CoreResponse> {
    const user = (req as any).user;
    const data = await this.versionService.getVersions(planId, user);
    return {
      message: 'Get versions successfully',
      data: {
        versions: data,
      },
    };
  }

  @Post('budget-plans/:planId/versions')
  async createVersionClone(
    @Param('planId') planId: string,
    @Body() dto: CreateVersionCloneDto,
    @Req() req: Request,
  ): Promise<CoreResponse> {
    const user = (req as any).user;
    const data = await this.versionService.createVersionClone(planId, dto, user);
    return {
      message: 'Create version clone successfully',
      data: {
        version: data,
      },
    };
  }

  @Get('budget-plan-versions/:versionId')
  async getVersionDetail(
    @Param('versionId') versionId: string,
    @Req() req: Request,
  ): Promise<CoreResponse> {
    const user = (req as any).user;
    const data = await this.versionService.getVersionDetail(versionId, user);
    return {
      message: 'Get version detail successfully',
      data: {
        version: data,
      },
    };
  }

  @Delete('budget-plan-versions/:versionId')
  async deleteVersionDraft(
    @Param('versionId') versionId: string,
    @Req() req: Request,
  ): Promise<CoreResponse> {
    const user = (req as any).user;
    await this.versionService.deleteVersionDraft(versionId, user);
    return {
      message: 'Draft version deleted successfully',
      data: null,
    };
  }

  @Get('budget-plan-versions/:versionId/summary')
  async getVersionSummary(
    @Param('versionId') versionId: string,
    @Req() req: Request,
  ): Promise<CoreResponse> {
    const user = (req as any).user;
    const data = await this.versionService.getVersionSummary(versionId, user);
    return {
      message: 'Get version summary successfully',
      data: {
        summary: data,
      },
    };
  }

  @Get('budget-plan-versions/:versionId/diff')
  async getVersionDiff(
    @Param('versionId') versionId: string,
    @Query('baseVersionId') baseVersionId: string,
    @Req() req: Request,
  ): Promise<CoreResponse> {
    const user = (req as any).user;
    const data = await this.versionService.getVersionDiff(versionId, baseVersionId, user);
    return {
      message: 'Get version diff successfully',
      data: {
        diff: data,
      },
    };
  }

  @Get('budget-plan-versions/:versionId/validation')
  async validateVersion(
    @Param('versionId') versionId: string,
    @Req() req: Request,
  ): Promise<CoreResponse> {
    const user = (req as any).user;
    const data = await this.versionService.validateVersion(versionId, user);
    return {
      message: 'Validate version successfully',
      data: {
        validation: data,
      },
    };
  }

  @Post('budget-plan-versions/:versionId/submission')
  async submitVersion(
    @Param('versionId') versionId: string,
    @Body() dto: SubmitVersionDto,
    @Req() req: Request,
  ): Promise<CoreResponse> {
    const user = (req as any).user;
    const data = await this.versionService.submitVersion(versionId, dto, user);
    return {
      message: 'Submit version successfully',
      data: {
        version: data,
      },
    };
  }
}

