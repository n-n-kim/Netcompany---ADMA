import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { repositoryProvider } from 'src/common/repository/repository.provider';
import { Club } from '../club/entities/club.entity';
import { FiscalYear } from '../fiscal-year/entities/fiscal-year.entity';
import { ReviewSubmission } from '../review/entities/review-submission.entity';
import { BudgetPlanController } from './budget-plan.controller';
import { BudgetPlan } from './entities/budget-plan.entity';
import { BudgetPlanRepository } from './repositories/budget-plan.repository';
import { BudgetPlanService } from './services/budget-plan.service';

@Module({
  imports: [TypeOrmModule.forFeature([BudgetPlan, FiscalYear, Club, ReviewSubmission])],
  controllers: [BudgetPlanController],
  providers: [repositoryProvider(BudgetPlanRepository, BudgetPlan), BudgetPlanService],
  exports: [BudgetPlanService],
})
export class BudgetPlanModule {}
