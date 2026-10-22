import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BudgetPlan } from './entities/budget-plan.entity';
import { BudgetPlanRepository } from './repositories/budget-plan.repository';
import { BudgetPlanService } from './services/budget-plan.service';
import { BudgetPlanProvisioningService } from './services/budget-plan-provisioning.service';
import { BudgetPlanController } from './budget-plan.controller';
import { UserModule } from '../user/user.module';
import { FiscalYearModule } from '../fiscal-year/fiscal-year.module';
import { ClubModule } from '../club/club.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([BudgetPlan]),
    UserModule,
    ClubModule,
    forwardRef(() => FiscalYearModule),
  ],

  controllers: [BudgetPlanController],
  providers: [
    {
      provide: BudgetPlanRepository,
      useFactory: (dataSource: DataSource) =>
        new BudgetPlanRepository(BudgetPlan, dataSource.createEntityManager()),
      inject: [DataSource],
    },
    BudgetPlanService,
    BudgetPlanProvisioningService,
  ],
  exports: [BudgetPlanRepository, BudgetPlanService, BudgetPlanProvisioningService],
})
export class BudgetPlanModule {}
