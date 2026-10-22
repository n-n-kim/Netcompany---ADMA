import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ContributorAssignment } from './entities/contributor-assignment.entity';
import { ContributorAssignmentRepository } from './repositories/contributor-assignment.repository';
import { ContributorAssignmentService } from './services/contributor-assignment.service';
import { ContributorAssignmentController } from './contributor-assignment.controller';

@Module({
  imports: [TypeOrmModule.forFeature([ContributorAssignment])],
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

