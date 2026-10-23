import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AgendaItem } from './entities/agenda-item.entity';
import { AgendaItemRepository } from './repositories/agenda-item.repository';
import { AgendaItemService } from './services/agenda-item.service';
import { AgendaItemController } from './agenda-item.controller';
import { Event } from '../event/entities/event.entity';
import { RecurrenceRule } from '../recurrence-rule/entities/recurrence-rule.entity';
import { BudgetPlanVersion } from '../budget-plan-version/entities/budget-plan-version.entity';
import { BudgetPlan } from '../budget-plan/entities/budget-plan.entity';
import { FiscalYear } from '../fiscal-year/entities/fiscal-year.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([AgendaItem, Event, RecurrenceRule, BudgetPlanVersion, BudgetPlan, FiscalYear]),
  ],
  controllers: [AgendaItemController],
  providers: [
    {
      provide: AgendaItemRepository,
      useFactory: (dataSource: DataSource) =>
        new AgendaItemRepository(AgendaItem, dataSource.createEntityManager()),
      inject: [DataSource],
    },
    AgendaItemService,
  ],
  exports: [AgendaItemRepository, AgendaItemService],
})
export class AgendaItemModule {}
