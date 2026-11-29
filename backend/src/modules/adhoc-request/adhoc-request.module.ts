import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { repositoryProvider } from 'src/common/repository/repository.provider';
import { AdhocRequestController } from './adhoc-request.controller';
import { AdhocRequest } from './entities/adhoc-request.entity';
import { AdhocRequestRepository } from './repositories/adhoc-request.repository';
import { AdhocRequestService } from './services/adhoc-request.service';

@Module({
  imports: [TypeOrmModule.forFeature([AdhocRequest])],
  controllers: [AdhocRequestController],
  providers: [repositoryProvider(AdhocRequestRepository, AdhocRequest), AdhocRequestService],
})
export class AdhocRequestModule {}
