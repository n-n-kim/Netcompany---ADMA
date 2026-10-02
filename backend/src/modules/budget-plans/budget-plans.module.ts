import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ClubModule } from '../club/club.module';
import { FiscalYearModule } from '../fiscal-year/fiscal-year.module';
import { UserModule } from '../user/user.module';
import { BudgetPlansController } from './budget-plans.controller';
import { BudgetPlanHistory } from './entities/budget-plan-history.entity';
import { BudgetPlan } from './entities/budget-plan.entity';
import { BudgetPlanGroup } from './entities/budget-plan-group.entity';
import { BudgetPlanItem } from './entities/budget-plan-item.entity';
import { BudgetPlanRepository } from './repositories/budget-plan.repository';
import { BudgetPlansService } from './services/budget-plans.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      BudgetPlan,
      BudgetPlanHistory,
      BudgetPlanGroup,
      BudgetPlanItem,
    ]),
    UserModule,
    ClubModule,
    FiscalYearModule,
  ],
  controllers: [BudgetPlansController],
  providers: [
    {
      provide: BudgetPlanRepository,
      useFactory: (dataSource: DataSource) =>
        new BudgetPlanRepository(
          BudgetPlan,
          dataSource.createEntityManager(),
        ),
      inject: [DataSource],
    },
    BudgetPlansService,
  ],
  exports: [BudgetPlanRepository, BudgetPlansService],
})
export class BudgetPlansModule {}
