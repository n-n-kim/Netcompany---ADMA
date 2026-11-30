import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { repositoryProvider } from 'src/common/repository/repository.provider';
import { CancellationRequest } from '../session-workspace/entities/cancellation-request.entity';
import { Occurrence } from './entities/occurrence.entity';
import { OccurrenceController } from './occurrence.controller';
import { OccurrenceRepository } from './repositories/occurrence.repository';
import { OccurrenceService } from './services/occurrence.service';

@Module({
  imports: [TypeOrmModule.forFeature([Occurrence, CancellationRequest])],
  controllers: [OccurrenceController],
  providers: [repositoryProvider(OccurrenceRepository, Occurrence), OccurrenceService],
})
export class OccurrenceModule {}
