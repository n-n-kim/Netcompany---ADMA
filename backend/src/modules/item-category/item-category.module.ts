import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { repositoryProvider } from 'src/common/repository/repository.provider';
import { ItemCategory } from './entities/item-category.entity';
import { Item } from '../item/entities/item.entity';
import { ItemCategoryController } from './item-category.controller';
import { ItemCategoryRepository, ItemCategoryService } from './item-category.service';

@Module({
  imports: [TypeOrmModule.forFeature([ItemCategory, Item])],
  controllers: [ItemCategoryController],
  providers: [repositoryProvider(ItemCategoryRepository, ItemCategory), ItemCategoryService],
})
export class ItemCategoryModule {}
