import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { repositoryProvider } from 'src/common/repository/repository.provider';
import { User } from '../user/entities/user.entity';
import { AssignmentController } from './assignment.controller';
import { Assignment } from './entities/assignment.entity';
import { AssignmentRepository } from './repositories/assignment.repository';
import { AssignmentService } from './services/assignment.service';

@Module({
  imports: [TypeOrmModule.forFeature([Assignment, User])],
  controllers: [AssignmentController],
  providers: [repositoryProvider(AssignmentRepository, Assignment), AssignmentService],
})
export class AssignmentModule {}
