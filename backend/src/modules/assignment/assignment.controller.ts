import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { UserPayload } from 'src/common/types/user-payload';
import { AssignmentListQueryDto } from './dto/queries/assignment-list-query.dto';
import { CreateAssignmentBodyDto } from './dto/requests/create-assignment-body.dto';
import { PatchAssignmentBodyDto } from './dto/requests/patch-assignment-body.dto';
import { AssignmentService } from './services/assignment.service';

@Controller('assignments')
export class AssignmentController {
  constructor(private readonly assignmentService: AssignmentService) {}

  @Get()
  async findAll(@Query() query: AssignmentListQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const result = await this.assignmentService.findAll(query, user);
    return { message: 'Get assignment list successfully', data: { assignments: result.data, pagination: result.pagination } };
  }

  @Post()
  async create(@Body() body: CreateAssignmentBodyDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Create assignment successfully', data: { assignment: await this.assignmentService.create(body, user) } };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PatchAssignmentBodyDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    return {
      message: 'Update assignment successfully',
      data: { assignment: await this.assignmentService.update(id, body, user) },
    };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.assignmentService.remove(id, user);
  }
}
