import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ContributorAssignment } from './entities/contributor-assignment.entity';
import { ContributorAssignmentRepository } from './repositories/contributor-assignment.repository';
import { ContributorAssignmentService } from './services/contributor-assignment.service';
import { ContributorAssignmentController } from './contributor-assignment.controller';
import { Event } from '../event/entities/event.entity';
import { User } from '../user/entities/user.entity';
import { BudgetPlanVersion } from '../budget-plan-version/entities/budget-plan-version.entity';
import { BudgetPlan } from '../budget-plan/entities/budget-plan.entity';
import { FiscalYear } from '../fiscal-year/entities/fiscal-year.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([ContributorAssignment, Event, User, BudgetPlanVersion, BudgetPlan, FiscalYear]),
  ],
  controllers: [ContributorAssignmentController],
  providers: [
    {
      provide: ContributorAssignmentRepository,
      useFactory: (dataSource: DataSource) =>
        new ContributorAssignmentRepository(ContributorAssignment, dataSource.createEntityManager()),
      inject: [DataSource],
    },
    ContributorAssignmentService,
  ],
  exports: [ContributorAssignmentRepository, ContributorAssignmentService],
})
export class ContributorAssignmentModule {}
