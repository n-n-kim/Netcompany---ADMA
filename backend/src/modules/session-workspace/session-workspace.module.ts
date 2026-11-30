import { Module } from '@nestjs/common';
import { Assignment } from '../assignment/entities/assignment.entity';
import { AdhocRequest } from '../adhoc-request/entities/adhoc-request.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BudgetPlan } from '../budget-plan/entities/budget-plan.entity';
import { Event } from '../event/entities/event.entity';
import { Occurrence } from '../occurrence/entities/occurrence.entity';
import { User } from '../user/entities/user.entity';
import { CancellationRequest } from './entities/cancellation-request.entity';
import { Milestone } from './entities/milestone.entity';
import { Task } from './entities/task.entity';
import { ThreadComment } from './entities/thread-comment.entity';
import { Thread } from './entities/thread.entity';
import { SessionAccess } from './services/session-access.service';
import { SessionWorkspaceService } from './services/session-workspace.service';
import { MilestoneController, TaskController, ThreadController, ThreadCommentController, CancellationRequestController } from './session-workspace.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Assignment,
      Occurrence,
      Event,
      BudgetPlan,
      User,
      Milestone,
      Task,
      Thread,
      ThreadComment,
      CancellationRequest,
      AdhocRequest,
    ]),
  ],
  controllers: [MilestoneController, TaskController, ThreadController, ThreadCommentController, CancellationRequestController],
  providers: [SessionAccess, SessionWorkspaceService],
})
export class SessionWorkspaceModule {}
