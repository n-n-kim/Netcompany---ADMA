import { Controller, Get, Query, Post, Body, Patch, Param, ParseUUIDPipe, Delete, HttpCode } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { UserPayload } from 'src/common/types/user-payload';
import { CancellationListDto } from './dto/queries/cancellation-list.dto';
import { CommentListDto } from './dto/queries/comment-list.dto';
import { MilestoneListDto } from './dto/queries/milestone-list.dto';
import { TaskListDto } from './dto/queries/task-list.dto';
import { ThreadListDto } from './dto/queries/thread-list.dto';
import { CreateCancellationDto } from './dto/requests/create-cancellation.dto';
import { CreateCommentDto } from './dto/requests/create-comment.dto';
import { CreateMilestoneDto } from './dto/requests/create-milestone.dto';
import { CreateTaskDto } from './dto/requests/create-task.dto';
import { CreateThreadDto } from './dto/requests/create-thread.dto';
import { DecideCancellationDto } from './dto/requests/decide-cancellation.dto';
import { PatchMilestoneDto } from './dto/requests/patch-milestone.dto';
import { PatchTaskDto } from './dto/requests/patch-task.dto';
import { SessionWorkspaceService } from './services/session-workspace.service';

// ─── controllers ─────────────────────────────────────────────────────────────

@Controller('milestones')
export class MilestoneController {
  constructor(private readonly service: SessionWorkspaceService) {}

  @Get()
  async list(@Query() query: MilestoneListDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Get milestone list successfully', data: { milestones: await this.service.listMilestones(query, user) } };
  }

  @Post()
  async create(@Body() body: CreateMilestoneDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Create milestone successfully', data: { milestone: await this.service.createMilestone(body, user) } };
  }

  @Patch(':id')
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() body: PatchMilestoneDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Update milestone successfully', data: { milestone: await this.service.updateMilestone(id, body, user) } };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.service.removeMilestone(id, user);
  }
}

@Controller('tasks')
export class TaskController {
  constructor(private readonly service: SessionWorkspaceService) {}

  @Get()
  async list(@Query() query: TaskListDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Get task list successfully', data: { tasks: await this.service.listTasks(query, user) } };
  }

  @Post()
  async create(@Body() body: CreateTaskDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Create task successfully', data: { task: await this.service.createTask(body, user) } };
  }

  @Patch(':id')
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() body: PatchTaskDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Update task successfully', data: { task: await this.service.updateTask(id, body, user) } };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.service.removeTask(id, user);
  }
}

@Controller('threads')
export class ThreadController {
  constructor(private readonly service: SessionWorkspaceService) {}

  @Get()
  async list(@Query() query: ThreadListDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Get thread list successfully', data: { threads: await this.service.listThreads(query, user) } };
  }

  @Post()
  async create(@Body() body: CreateThreadDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Create thread successfully', data: { thread: await this.service.createThread(body, user) } };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.service.removeThread(id, user);
  }
}

@Controller('thread-comments')
export class ThreadCommentController {
  constructor(private readonly service: SessionWorkspaceService) {}

  @Get()
  async list(@Query() query: CommentListDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Get comment list successfully', data: { comments: await this.service.listComments(query, user) } };
  }

  @Post()
  async create(@Body() body: CreateCommentDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Create comment successfully', data: { comment: await this.service.createComment(body, user) } };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.service.removeComment(id, user);
  }
}

@Controller('cancellation-requests')
export class CancellationRequestController {
  constructor(private readonly service: SessionWorkspaceService) {}

  @Get()
  async list(@Query() query: CancellationListDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return {
      message: 'Get cancellation request list successfully',
      data: { cancellationRequests: await this.service.listCancellations(query, user) },
    };
  }

  @Post()
  async create(@Body() body: CreateCancellationDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return {
      message: 'Request cancellation successfully',
      data: { cancellationRequest: await this.service.requestCancellation(body, user) },
    };
  }

  /** Closed: the club owner cancels a session directly; the board only reads (403 for everyone). */
  @Patch(':id')
  async decide(@Param('id', ParseUUIDPipe) id: string, @Body() body: DecideCancellationDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return {
      message: 'Decide cancellation successfully',
      data: { cancellationRequest: await this.service.decideCancellation(id, body, user) },
    };
  }

  @Delete(':id')
  @HttpCode(204)
  async withdraw(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.service.withdrawCancellation(id, user);
  }
}
