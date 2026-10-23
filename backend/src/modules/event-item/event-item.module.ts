import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { EventItem } from './entities/event-item.entity';
import { EventItemRepository } from './repositories/event-item.repository';
import { EventItemService } from './services/event-item.service';
import { EventBudgetSummaryService } from './services/event-budget-summary.service';
import { EventItemController } from './event-item.controller';
import { Event } from '../event/entities/event.entity';
import { Vendor } from '../vendor/entities/vendor.entity';
import { ItemBreakdown } from '../item-breakdown/entities/item-breakdown.entity';
import { PlannedOccurrenceItem } from '../planned-occurrence-item/entities/planned-occurrence-item.entity';
import { RecurrenceRule } from '../recurrence-rule/entities/recurrence-rule.entity';
import { RecurrenceException } from '../recurrence-exception/entities/recurrence-exception.entity';
import { BudgetPlanVersion } from '../budget-plan-version/entities/budget-plan-version.entity';
import { BudgetPlan } from '../budget-plan/entities/budget-plan.entity';
import { FiscalYear } from '../fiscal-year/entities/fiscal-year.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      EventItem,
      Event,
      Vendor,
      ItemBreakdown,
      PlannedOccurrenceItem,
      RecurrenceRule,
      RecurrenceException,
      BudgetPlanVersion,
      BudgetPlan,
      FiscalYear,
    ]),
  ],
  controllers: [EventItemController],
  providers: [
    {
      provide: EventItemRepository,
      useFactory: (dataSource: DataSource) =>
        new EventItemRepository(EventItem, dataSource.createEntityManager()),
      inject: [DataSource],
    },
    EventItemService,
    EventBudgetSummaryService,
  ],
  exports: [EventItemRepository, EventItemService],
})
export class EventItemModule {}
