import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { RecurrenceRule } from './entities/recurrence-rule.entity';
import { RecurrenceRuleRepository } from './repositories/recurrence-rule.repository';
import { RecurrenceRuleService } from './services/recurrence-rule.service';
import { RecurrenceRuleController } from './recurrence-rule.controller';
import { Event } from '../event/entities/event.entity';
import { BudgetPlanVersion } from '../budget-plan-version/entities/budget-plan-version.entity';
import { BudgetPlan } from '../budget-plan/entities/budget-plan.entity';
import { FiscalYear } from '../fiscal-year/entities/fiscal-year.entity';
import { RecurrenceException } from '../recurrence-exception/entities/recurrence-exception.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RecurrenceRule,
      Event,
      BudgetPlanVersion,
      BudgetPlan,
      FiscalYear,
      RecurrenceException,
    ]),
  ],
  controllers: [RecurrenceRuleController],
  providers: [
    {
      provide: RecurrenceRuleRepository,
      useFactory: (dataSource: DataSource) =>
        new RecurrenceRuleRepository(RecurrenceRule, dataSource.createEntityManager()),
      inject: [DataSource],
    },
    RecurrenceRuleService,
  ],
  exports: [RecurrenceRuleRepository, RecurrenceRuleService],
})
export class RecurrenceRuleModule {}
