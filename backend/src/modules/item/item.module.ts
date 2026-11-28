import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { repositoryProvider } from 'src/common/repository/repository.provider';
import { EventVendor } from '../event-vendor/entities/event-vendor.entity';
import { ItemCategory } from '../item-category/entities/item-category.entity';
import { ItemSelection } from '../item-selection/entities/item-selection.entity';
import { Occurrence } from '../occurrence/entities/occurrence.entity';
import { Item } from './entities/item.entity';
import { EventBudgetSummaryController, ItemController } from './item.controller';
import { ItemRepository } from './repositories/item.repository';
import { ItemService } from './services/item.service';

@Module({
  imports: [TypeOrmModule.forFeature([Item, ItemSelection, ItemCategory, EventVendor, Occurrence])],
  controllers: [ItemController, EventBudgetSummaryController],
  providers: [repositoryProvider(ItemRepository, Item), ItemService],
})
export class ItemModule {}
