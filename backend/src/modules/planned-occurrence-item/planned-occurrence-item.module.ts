import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { PlannedOccurrenceItem } from './entities/planned-occurrence-item.entity';
import { PlannedOccurrenceItemRepository } from './repositories/planned-occurrence-item.repository';
import { PlannedOccurrenceItemService } from './services/planned-occurrence-item.service';
import { PlannedOccurrenceItemController } from './planned-occurrence-item.controller';
import { EventItem } from '../event-item/entities/event-item.entity';
import { Event } from '../event/entities/event.entity';
import { RecurrenceRule } from '../recurrence-rule/entities/recurrence-rule.entity';
import { BudgetPlanVersion } from '../budget-plan-version/entities/budget-plan-version.entity';
import { BudgetPlan } from '../budget-plan/entities/budget-plan.entity';
import { FiscalYear } from '../fiscal-year/entities/fiscal-year.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PlannedOccurrenceItem,
      EventItem,
      Event,
      RecurrenceRule,
      BudgetPlanVersion,
      BudgetPlan,
      FiscalYear,
    ]),
  ],
  controllers: [PlannedOccurrenceItemController],
  providers: [
    {
      provide: PlannedOccurrenceItemRepository,
      useFactory: (dataSource: DataSource) =>
        new PlannedOccurrenceItemRepository(PlannedOccurrenceItem, dataSource.createEntityManager()),
      inject: [DataSource],
    },
    PlannedOccurrenceItemService,
  ],
  exports: [PlannedOccurrenceItemRepository, PlannedOccurrenceItemService],
})
export class PlannedOccurrenceItemModule {}
