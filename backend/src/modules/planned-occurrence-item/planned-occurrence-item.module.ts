import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { PlannedOccurrenceItem } from './entities/planned-occurrence-item.entity';
import { PlannedOccurrenceItemRepository } from './repositories/planned-occurrence-item.repository';
import { PlannedOccurrenceItemService } from './services/planned-occurrence-item.service';
import { PlannedOccurrenceItemController } from './planned-occurrence-item.controller';

@Module({
  imports: [TypeOrmModule.forFeature([PlannedOccurrenceItem])],
  controllers: [PlannedOccurrenceItemController],
  providers: [
    {
      provide: PlannedOccurrenceItemRepository,
      useFactory: (dataSource: DataSource) =>
        new PlannedOccurrenceItemRepository(PlannedOccurrenceItem, dataSource.createEntityManager()),
      inject: [DataSource],
    },
    PlannedOccurrenceItemService,
  ],
  exports: [PlannedOccurrenceItemRepository, PlannedOccurrenceItemService],
})
export class PlannedOccurrenceItemModule {}

