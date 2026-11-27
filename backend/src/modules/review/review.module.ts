import { Body, Controller, Delete, Get, HttpCode, Module, Param, ParseUUIDPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { repositoryProvider } from 'src/common/repository/repository.provider';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { UserPayload } from 'src/common/types/user-payload';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { BudgetPlan } from '../budget-plan/entities/budget-plan.entity';
import { BudgetPlanModule } from '../budget-plan/budget-plan.module';
import { FiscalYear } from '../fiscal-year/entities/fiscal-year.entity';
import { Club } from '../club/entities/club.entity';
import { Event } from '../event/entities/event.entity';
import { Item } from '../item/entities/item.entity';
import { AnnualPurchaseItem } from '../annual-purchase/entities/annual-purchase-item.entity';
import { ReviewSubmission } from './entities/review-submission.entity';
import { ReviewItem } from './entities/review-item.entity';
import { ReviewComment } from './entities/review-comment.entity';
import { ReviewSubmissionRepository, ReviewSubmissionService } from './review-submission.service';
import { ReviewCommentRepository, ReviewCommentService, ReviewItemRepository, ReviewItemService } from './review-item.service';
import { ReviewQueueService } from './review-queue.service';
import {
  BulkReviewItemsBodyDto,
  CommentListQueryDto,
  CreateCommentBodyDto,
  CreateSubmissionBodyDto,
  DecisionNoteBodyDto,
  PatchCommentBodyDto,
  ClubResolutionBodyDto,
  RejectBodyDto,
  ReviewItemListQueryDto,
  ReviewQueueQueryDto,
  SubmissionListQueryDto,
  UpsertReviewItemBodyDto,
} from './review.dto';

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
  async complete(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: DecisionNoteBodyDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    return { message: 'Review completed', data: { reviewSubmission: await this.service.complete(id, body, user) } };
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

@Module({
  imports: [
    TypeOrmModule.forFeature([ReviewSubmission, ReviewItem, ReviewComment, BudgetPlan, FiscalYear, Club, Event, Item, AnnualPurchaseItem]),
    BudgetPlanModule,
  ],
  controllers: [ReviewSubmissionController, ReviewItemController, ReviewCommentController, ReviewQueueController],
  providers: [
    repositoryProvider(ReviewSubmissionRepository, ReviewSubmission),
    repositoryProvider(ReviewItemRepository, ReviewItem),
    repositoryProvider(ReviewCommentRepository, ReviewComment),
    ReviewSubmissionService,
    ReviewItemService,
    ReviewCommentService,
    ReviewQueueService,
  ],
})
export class ReviewModule {}
