import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { EventItem } from './entities/event-item.entity';
import { EventItemRepository } from './repositories/event-item.repository';
import { EventItemService } from './services/event-item.service';
import { EventItemController } from './event-item.controller';

@Module({
  imports: [TypeOrmModule.forFeature([EventItem])],
  controllers: [EventItemController],
  providers: [
    {
      provide: EventItemRepository,
      useFactory: (dataSource: DataSource) =>
        new EventItemRepository(EventItem, dataSource.createEntityManager()),
      inject: [DataSource],
    },
    EventItemService,
  ],
  exports: [EventItemRepository, EventItemService],
})
export class EventItemModule {}

