import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { repositoryProvider } from 'src/common/repository/repository.provider';
import { Assignment } from './entities/assignment.entity';
import { User } from '../user/entities/user.entity';
import { AssignmentController } from './assignment.controller';
import { AssignmentRepository, AssignmentService } from './assignment.service';

@Module({
  imports: [TypeOrmModule.forFeature([Assignment, User])],
  controllers: [AssignmentController],
  providers: [repositoryProvider(AssignmentRepository, Assignment), AssignmentService],
})
export class AssignmentModule {}
