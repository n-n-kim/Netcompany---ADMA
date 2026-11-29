import { Module } from '@nestjs/common';
import { AdhocRequest } from '../adhoc-request/entities/adhoc-request.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Assignment } from '../assignment/entities/assignment.entity';
import { BudgetPlan } from '../budget-plan/entities/budget-plan.entity';
import { Club } from '../club/entities/club.entity';
import { Event } from '../event/entities/event.entity';
import { ItemSelection } from '../item-selection/entities/item-selection.entity';
import { Item } from '../item/entities/item.entity';
import { Occurrence } from '../occurrence/entities/occurrence.entity';
import { CancellationRequest } from '../session-workspace/entities/cancellation-request.entity';
import { EventOperationController } from './event-operation.controller';
import { EventOperationService } from './services/event-operation.service';

@Module({
  imports: [TypeOrmModule.forFeature([BudgetPlan, Club, Event, Occurrence, Item, ItemSelection, Assignment, CancellationRequest, AdhocRequest])],
  controllers: [EventOperationController],
  providers: [EventOperationService],
})
export class EventOperationModule {}
