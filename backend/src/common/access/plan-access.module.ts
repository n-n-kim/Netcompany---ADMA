import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BudgetPlan } from 'src/modules/budget-plan/entities/budget-plan.entity';
import { FiscalYear } from 'src/modules/fiscal-year/entities/fiscal-year.entity';
import { Event } from 'src/modules/event/entities/event.entity';
import { AdhocRequest } from 'src/modules/adhoc-request/entities/adhoc-request.entity';
import { PlanAccessService } from './plan-access.service';
import { PlanDataService } from './plan-data.service';

/** Global: every planning module injects these without importing this module. */
@Global()
@Module({
  imports: [TypeOrmModule.forFeature([BudgetPlan, FiscalYear, Event, AdhocRequest])],
  providers: [PlanAccessService, PlanDataService],
  exports: [PlanAccessService, PlanDataService],
})
export class PlanAccessModule {}
