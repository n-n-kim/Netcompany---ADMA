import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { RecurrenceException } from './entities/recurrence-exception.entity';
import { RecurrenceExceptionRepository } from './repositories/recurrence-exception.repository';
import { RecurrenceExceptionService } from './services/recurrence-exception.service';
import { RecurrenceExceptionController } from './recurrence-exception.controller';
import { RecurrenceRule } from '../recurrence-rule/entities/recurrence-rule.entity';
import { Event } from '../event/entities/event.entity';
import { BudgetPlanVersion } from '../budget-plan-version/entities/budget-plan-version.entity';
import { BudgetPlan } from '../budget-plan/entities/budget-plan.entity';
import { FiscalYear } from '../fiscal-year/entities/fiscal-year.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RecurrenceException,
      RecurrenceRule,
      Event,
      BudgetPlanVersion,
      BudgetPlan,
      FiscalYear,
    ]),
  ],
  controllers: [RecurrenceExceptionController],
  providers: [
    {
      provide: RecurrenceExceptionRepository,
      useFactory: (dataSource: DataSource) =>
        new RecurrenceExceptionRepository(RecurrenceException, dataSource.createEntityManager()),
      inject: [DataSource],
    },
    RecurrenceExceptionService,
  ],
  exports: [RecurrenceExceptionRepository, RecurrenceExceptionService],
})
export class RecurrenceExceptionModule {}
