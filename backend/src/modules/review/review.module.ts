import { Module } from '@nestjs/common';
import { User } from '../user/entities/user.entity';
import { AdhocRequest } from '../adhoc-request/entities/adhoc-request.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { repositoryProvider } from 'src/common/repository/repository.provider';
import { AnnualPurchaseItem } from '../annual-purchase/entities/annual-purchase-item.entity';
import { BudgetPlanModule } from '../budget-plan/budget-plan.module';
import { NotificationModule } from '../notification/notification.module';
import { BudgetPlan } from '../budget-plan/entities/budget-plan.entity';
import { Club } from '../club/entities/club.entity';
import { Event } from '../event/entities/event.entity';
import { FiscalYear } from '../fiscal-year/entities/fiscal-year.entity';
import { Item } from '../item/entities/item.entity';
import { ReviewComment } from './entities/review-comment.entity';
import { ReviewItem } from './entities/review-item.entity';
import { ReviewSubmission } from './entities/review-submission.entity';
import { ReviewCommentRepository } from './repositories/review-comment.repository';
import { ReviewItemRepository } from './repositories/review-item.repository';
import { ReviewSubmissionRepository } from './repositories/review-submission.repository';
import { ReviewSubmissionController, ReviewItemController, ReviewCommentController, ReviewQueueController } from './review.controller';
import { ReviewCommentService } from './services/review-comment.service';
import { ReviewItemService } from './services/review-item.service';
import { ReviewQueueService } from './services/review-queue.service';
import { ReviewSubmissionService } from './services/review-submission.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      AdhocRequest,ReviewSubmission, ReviewItem, ReviewComment, BudgetPlan, FiscalYear, Club, Event, Item, AnnualPurchaseItem, User]),
    BudgetPlanModule,
    NotificationModule,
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
