import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { ContributorAssignmentService } from './services/contributor-assignment.service';
import { ContributorAssignmentListQueryDto } from './dtos/queries/contributor-assignment-list-query.dto';
import {
  CreateContributorAssignmentBodyDto,
  PatchContributorAssignmentBodyDto,
} from './dtos/requests/contributor-assignment-requests.dto';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { UserPayload } from 'src/common/types/user-payload';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { setLocation } from 'src/common/utils/http';

@Controller('contributor-assignments')
export class ContributorAssignmentController {
  constructor(private readonly contributorAssignmentService: ContributorAssignmentService) {}

  @Get()
  async findAll(
    @Query() query: ContributorAssignmentListQueryDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    const result = await this.contributorAssignmentService.findAll(query, user);
    return { message: 'Get contributor assignment list successfully', data: { contributorAssignments: result.data, pagination: result.pagination } };
  }

  @Post()
  async create(
    @Body() body: CreateContributorAssignmentBodyDto,
    @CurrentUser() user: UserPayload,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CoreResponse> {
    const contributorAssignment = await this.contributorAssignmentService.create(body, user);
    setLocation(res, 'contributor-assignments', contributorAssignment.id);
    return { message: 'Create contributor assignment successfully', data: { contributorAssignment } };
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const contributorAssignment = await this.contributorAssignmentService.findOne(id, user);
    return { message: 'Get contributor assignment successfully', data: { contributorAssignment } };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PatchContributorAssignmentBodyDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    const contributorAssignment = await this.contributorAssignmentService.update(id, body, user);
    return { message: 'Update contributor assignment successfully', data: { contributorAssignment } };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.contributorAssignmentService.remove(id, user);
  }
}
