import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { repositoryProvider } from 'src/common/repository/repository.provider';
import { AgendaItem } from './entities/agenda-item.entity';
import { AgendaItemController } from './agenda-item.controller';
import { AgendaItemRepository, AgendaItemService } from './agenda-item.service';

@Module({
  imports: [TypeOrmModule.forFeature([AgendaItem])],
  controllers: [AgendaItemController],
  providers: [repositoryProvider(AgendaItemRepository, AgendaItem), AgendaItemService],
})
export class AgendaItemModule {}
