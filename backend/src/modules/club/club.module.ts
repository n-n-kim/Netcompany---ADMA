import { Module } from '@nestjs/common';
import { ClubController } from './club.controller';
import { ClubRepository } from './repositories/club.repository';
import { ClubService } from './services/club.service';

@Module({
  imports: [],
  controllers: [ClubController],
  providers: [ClubRepository, ClubService],
  exports: [ClubRepository, ClubService],
})
export class ClubModule { }
