import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BudgetPlanVersion } from './entities/budget-plan-version.entity';
import { BudgetPlanVersionRepository } from './repositories/budget-plan-version.repository';
import { BudgetPlanVersionService } from './services/budget-plan-version.service';
import { BudgetPlanVersionController } from './budget-plan-version.controller';
import { BudgetPlanModule } from '../budget-plan/budget-plan.module';
import { UserModule } from '../user/user.module';
import { FiscalYearModule } from '../fiscal-year/fiscal-year.module';
import { BudgetPlanRepository } from '../budget-plan/repositories/budget-plan.repository';
import { FiscalYearRepository } from '../fiscal-year/repositories/fiscal-year.repository';

@Module({
  imports: [
    TypeOrmModule.forFeature([BudgetPlanVersion]),
    BudgetPlanModule,
    UserModule,
    FiscalYearModule,
  ],
  controllers: [BudgetPlanVersionController],
  providers: [
    {
      provide: BudgetPlanVersionRepository,
      useFactory: (dataSource: DataSource) =>
        new BudgetPlanVersionRepository(
          BudgetPlanVersion,
          dataSource.createEntityManager(),
        ),
      inject: [DataSource],
    },
    {
      provide: BudgetPlanVersionService,
      useFactory: (
        versionRepo: BudgetPlanVersionRepository,
        planRepo: BudgetPlanRepository,
        fiscalYearRepo: FiscalYearRepository,
        dataSource: DataSource,
      ) => new BudgetPlanVersionService(versionRepo, planRepo, fiscalYearRepo, dataSource),
      inject: [
        BudgetPlanVersionRepository,
        BudgetPlanRepository,
        FiscalYearRepository,
        DataSource,
      ],
    },
  ],
  exports: [BudgetPlanVersionRepository, BudgetPlanVersionService],
})
export class BudgetPlanVersionModule {}
