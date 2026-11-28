import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { repositoryProvider } from 'src/common/repository/repository.provider';
import { Item } from '../item/entities/item.entity';
import { Occurrence } from '../occurrence/entities/occurrence.entity';
import { ItemSelection } from './entities/item-selection.entity';
import { ItemSelectionController } from './item-selection.controller';
import { ItemSelectionRepository } from './repositories/item-selection.repository';
import { ItemSelectionService } from './services/item-selection.service';

@Module({
  imports: [TypeOrmModule.forFeature([ItemSelection, Item, Occurrence])],
  controllers: [ItemSelectionController],
  providers: [repositoryProvider(ItemSelectionRepository, ItemSelection), ItemSelectionService],
})
export class ItemSelectionModule {}
