import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ClubController } from './club.controller';
import { ClubRepository } from './repositories/club.repository';
import { ClubService } from './services/club.service';
import { Club } from './entities/club.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Club])],
  controllers: [ClubController],
  providers: [
    {
      provide: ClubRepository,
      useFactory: (dataSource: DataSource) => new ClubRepository(Club, dataSource.createEntityManager()),
      inject: [DataSource],
    },
    ClubService,
  ],
  exports: [ClubRepository, ClubService],
})
export class ClubModule { }

