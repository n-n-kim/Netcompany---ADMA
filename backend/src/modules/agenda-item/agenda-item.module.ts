import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AgendaItem } from './entities/agenda-item.entity';
import { AgendaItemRepository } from './repositories/agenda-item.repository';
import { AgendaItemService } from './services/agenda-item.service';
import { AgendaItemController } from './agenda-item.controller';

@Module({
  imports: [TypeOrmModule.forFeature([AgendaItem])],
  controllers: [AgendaItemController],
  providers: [
    {
      provide: AgendaItemRepository,
      useFactory: (dataSource: DataSource) =>
        new AgendaItemRepository(AgendaItem, dataSource.createEntityManager()),
      inject: [DataSource],
    },
    AgendaItemService,
  ],
  exports: [AgendaItemRepository, AgendaItemService],
})
export class AgendaItemModule {}

