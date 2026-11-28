import { Controller, Get, Query, Param, ParseUUIDPipe, Post, Body, Put, Patch, Delete, HttpCode } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { UserPayload } from 'src/common/types/user-payload';
import { CommentListQueryDto } from './dto/queries/comment-list-query.dto';
import { ReviewItemListQueryDto } from './dto/queries/review-item-list-query.dto';
import { ReviewQueueQueryDto } from './dto/queries/review-queue-query.dto';
import { SubmissionListQueryDto } from './dto/queries/submission-list-query.dto';
import { BulkReviewItemsBodyDto } from './dto/requests/bulk-review-items-body.dto';
import { ClubResolutionBodyDto } from './dto/requests/club-resolution-body.dto';
import { CreateCommentBodyDto } from './dto/requests/create-comment-body.dto';
import { CreateSubmissionBodyDto } from './dto/requests/create-submission-body.dto';
import { PatchCommentBodyDto } from './dto/requests/patch-comment-body.dto';
import { RejectBodyDto } from './dto/requests/reject-body.dto';
import { UpsertReviewItemBodyDto } from './dto/requests/upsert-review-item-body.dto';
import { ReviewCommentService } from './services/review-comment.service';
import { ReviewItemService } from './services/review-item.service';
import { ReviewQueueService } from './services/review-queue.service';
import { ReviewSubmissionService } from './services/review-submission.service';

@Controller('review-submissions')
export class ReviewSubmissionController {
  constructor(private readonly service: ReviewSubmissionService) {}

  @Get()
  async findAll(@Query() query: SubmissionListQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const result = await this.service.findAll(query, user);
    return { message: 'Get submission list successfully', data: { reviewSubmissions: result.data, pagination: result.pagination } };
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Get submission successfully', data: { reviewSubmission: await this.service.findOne(id, user) } };
  }

  @Get(':id/diff')
  async diff(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Get submission review state successfully', data: { reviewState: await this.service.diff(id, user) } };
  }

  @Post()
  async create(@Body() body: CreateSubmissionBodyDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Submit plan successfully', data: { reviewSubmission: await this.service.create(body, user) } };
  }

  @Post(':id/withdraw')
  async withdraw(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Withdraw submission successfully', data: { reviewSubmission: await this.service.withdraw(id, user) } };
  }

  @Post(':id/start-review')
  async startReview(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Review started', data: { reviewSubmission: await this.service.startReview(id, user) } };
  }

  @Post(':id/complete')
  async complete(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Review completed', data: { reviewSubmission: await this.service.complete(id, user) } };
  }

  @Post(':id/reject')
  async reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RejectBodyDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    return { message: 'Submission rejected', data: { reviewSubmission: await this.service.reject(id, body, user) } };
  }
}

@Controller('review-items')
export class ReviewItemController {
  constructor(private readonly service: ReviewItemService) {}

  @Get()
  async findAll(@Query() query: ReviewItemListQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const result = await this.service.findAll(query, user);
    return { message: 'Get review item list successfully', data: { reviewItems: result.data, pagination: result.pagination } };
  }

  /** Before `:id`-less PUT so "bulk" is matched first. */
  @Put('bulk')
  async bulk(@Body() body: BulkReviewItemsBodyDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Save review decisions successfully', data: { reviewItems: await this.service.bulk(body, user) } };
  }

  @Put()
  async upsert(@Body() body: UpsertReviewItemBodyDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Save review decision successfully', data: { reviewItem: await this.service.upsert(body, user) } };
  }

  /** The club marks a change request as fixed / not fixed on its side. */
  @Patch(':id/club-resolution')
  async clubResolution(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ClubResolutionBodyDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    return { message: 'Review item updated successfully', data: { reviewItem: await this.service.setClubResolution(id, body.resolved, user) } };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.service.remove(id, user);
  }
}

@Controller('review-comments')
export class ReviewCommentController {
  constructor(private readonly service: ReviewCommentService) {}

  @Get()
  async findAll(@Query() query: CommentListQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const result = await this.service.findAll(query, user);
    return { message: 'Get comment list successfully', data: { reviewComments: result.data, pagination: result.pagination } };
  }

  @Post()
  async create(@Body() body: CreateCommentBodyDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Create comment successfully', data: { reviewComment: await this.service.create(body, user) } };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PatchCommentBodyDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    return { message: 'Update comment successfully', data: { reviewComment: await this.service.update(id, body, user) } };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.service.remove(id, user);
  }
}

@Controller('review-queue')
export class ReviewQueueController {
  constructor(private readonly service: ReviewQueueService) {}

  @Get()
  async queue(@Query() query: ReviewQueueQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Get review queue successfully', data: await this.service.queue(query, user) };
  }
}
