import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { repositoryProvider } from 'src/common/repository/repository.provider';
import { FiscalYear } from './entities/fiscal-year.entity';
import { FiscalYearController } from './fiscal-year.controller';
import { FiscalYearRepository } from './repositories/fiscal-year.repository';
import { FiscalYearService } from './services/fiscal-year.service';
import { FiscalYearAllocationService } from './services/fiscal-year-allocation.service';
import { BudgetPlan } from '../budget-plan/entities/budget-plan.entity';
import { AdhocRequest } from '../adhoc-request/entities/adhoc-request.entity';
import { ReviewSubmission } from '../review/entities/review-submission.entity';

@Module({
  imports: [TypeOrmModule.forFeature([FiscalYear, BudgetPlan, AdhocRequest, ReviewSubmission])],
  controllers: [FiscalYearController],
  providers: [repositoryProvider(FiscalYearRepository, FiscalYear), FiscalYearService, FiscalYearAllocationService],
  exports: [FiscalYearService],
})
export class FiscalYearModule {}
