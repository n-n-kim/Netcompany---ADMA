import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { repositoryProvider } from 'src/common/repository/repository.provider';
import { AdhocRequest } from '../adhoc-request/entities/adhoc-request.entity';
import { BudgetPlan } from '../budget-plan/entities/budget-plan.entity';
import { Club } from '../club/entities/club.entity';
import { ReviewComment } from '../review/entities/review-comment.entity';
import { User } from '../user/entities/user.entity';
import { Notification } from './entities/notification.entity';
import { NotificationController } from './notification.controller';
import { NotificationRepository } from './repositories/notification.repository';
import { NotificationService } from './services/notification.service';

@Module({
  imports: [TypeOrmModule.forFeature([Notification, User, Club, BudgetPlan, AdhocRequest, ReviewComment])],
  controllers: [NotificationController],
  providers: [repositoryProvider(NotificationRepository, Notification), NotificationService],
  exports: [NotificationService],
})
export class NotificationModule {}
