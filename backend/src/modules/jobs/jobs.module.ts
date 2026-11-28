import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BudgetPlanModule } from '../budget-plan/budget-plan.module';
import { BudgetPlan } from '../budget-plan/entities/budget-plan.entity';
import { Event } from '../event/entities/event.entity';
import { FiscalYear } from '../fiscal-year/entities/fiscal-year.entity';
import { Occurrence } from '../occurrence/entities/occurrence.entity';
import { ReportsModule } from '../reports/reports.module';
import { ReportingJobs } from '../reports/services/reporting-jobs.service';
import { ReviewSubmission } from '../review/entities/review-submission.entity';
import { PlanningJobs } from './services/planning-jobs.service';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    TypeOrmModule.forFeature([FiscalYear, BudgetPlan, Event, Occurrence, ReviewSubmission]),
    BudgetPlanModule,
    ReportsModule,
  ],
  providers: [PlanningJobs, ReportingJobs],
})
export class JobsModule {}
